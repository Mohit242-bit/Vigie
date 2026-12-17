// Smoke test for a RUNNING Vigie (local, CI or your deployed URL):
//   SMOKE_URL=https://your-app.example npm run smoke       (default http://localhost:3000)
//   SMOKE_AI=1 npm run smoke                                (also makes ONE real AI call, so it spends one free-tier request)
// Checks that every page renders, the safety headers are on, the API refuses bad input, nothing secret leaks, and the AI capacity
// endpoint answers. It never sends anything on anyone's behalf. Exit code 1 if anything fails.
const base = (process.env.SMOKE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const withAi = process.env.SMOKE_AI === "1";
const T = () => AbortSignal.timeout(30_000);

interface Res { status: number; headers: Headers; text: string; json?: unknown }
async function get(path: string): Promise<Res> {
  const r = await fetch(base + path, { signal: T(), redirect: "manual" });
  const text = await r.text();
  let json: unknown; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: r.status, headers: r.headers, text, json };
}
async function post(path: string, body: string): Promise<Res> {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body, signal: T() });
  const text = await r.text();
  let json: unknown; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: r.status, headers: r.headers, text, json };
}
const must = (cond: unknown, msg: string) => { if (!cond) throw new Error(msg); };

const checks: [string, () => Promise<void>][] = [];
const check = (name: string, fn: () => Promise<void>) => checks.push([name, fn]);

for (const [path, needle] of [["/", "Vigie"], ["/rivals", "Rivals"], ["/replay", "Replay"], ["/proof", "Storm drill"], ["/start", "Scan your market"], ["/opportunities", "Opportunities"], ["/customers", "Customers"], ["/log", "Decision log"], ["/settings", "Settings"], ["/about", "What it can get wrong"], ["/welcome", "One big prompt"], ["/film", "The film"], ["/demo", "Opening the demo"]] as const) {
  check(`page ${path} renders`, async () => { const r = await get(path); must(r.status === 200, `HTTP ${r.status}`); must(r.text.includes(needle), `missing "${needle}"`); });
}
check("the link preview image is declared and served (1200×630 PNG)", async () => {
  const r = await get("/welcome");
  const m = r.text.match(/<meta property="og:image" content="([^"]+)"/);
  must(m, "no og:image tag");
  must(r.text.includes('og:image:width" content="1200"') && r.text.includes('og:image:height" content="630"'), "og:image is not 1200×630");
  const u = new URL(m![1].replace(/&amp;/g, "&")); // metadataBase may name the production site: fetch the same path from the site under test
  const img = await fetch(base + u.pathname + u.search, { signal: T() });
  must(img.status === 200, `HTTP ${img.status}`);
  must((img.headers.get("content-type") ?? "").startsWith("image/png"), "not a PNG");
});
check("unknown page gives the friendly 404", async () => { const r = await get("/no-such-page-" + Date.now()); must(r.status === 404, `HTTP ${r.status}`); must(r.text.includes("does not exist"), "custom 404 not shown"); });
check("safety headers are set and the framework is not advertised", async () => {
  const r = await get("/");
  must(r.headers.get("x-content-type-options") === "nosniff", "x-content-type-options");
  must(!!r.headers.get("x-frame-options"), "x-frame-options");
  must(!!r.headers.get("referrer-policy"), "referrer-policy");
  must(!r.headers.get("x-powered-by"), "x-powered-by is exposed");
});
check("/api/health answers and reports which providers have keys (booleans only)", async () => {
  const r = await get("/api/health"); must(r.status === 200, `HTTP ${r.status}`);
  const j = r.json as { ok?: boolean; ai?: Record<string, unknown> };
  must(j?.ok === true && j.ai && Object.values(j.ai).every((v) => typeof v === "boolean"), "unexpected shape");
  must(r.headers.get("cache-control")?.includes("no-store"), "health must not be cached");
});
check("/api/llm/status reports capacity and leaks no key", async () => {
  const r = await get("/api/llm/status"); must(r.status === 200, `HTTP ${r.status}`);
  const j = r.json as { mode?: string; lanes?: unknown[] };
  must(["full", "limited", "rules_only"].includes(String(j?.mode)) && Array.isArray(j.lanes), "unexpected shape");
  must(!/gsk_|AIza|sk-or-|ghp_|github_pat_|Bearer /.test(r.text), "status output contains something that looks like a secret");
  console.log(`      capacity: ${j.mode}, ${(j.lanes as { state: string }[]).filter((l) => l.state === "ready").length}/${j.lanes!.length} lanes ready`);
});
check("/api/llm refuses malformed requests without spending quota", async () => {
  const a = await post("/api/llm", "{not json"); must(a.status === 400, `bad json → HTTP ${a.status}`);
  const b = await post("/api/llm", JSON.stringify({ task: "nope", tier: "cheap", input: {} })); must(b.status === 400, `bad task → HTTP ${b.status}`);
});
check("/api/fetch refuses private and local addresses (SSRF)", async () => {
  for (const url of ["http://127.0.0.1/", "http://localhost:3000/api/health", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "file:///etc/passwd"]) {
    const r = await post("/api/fetch", JSON.stringify({ url }));
    const j = r.json as { ok?: boolean } | undefined;
    must(r.status >= 400 || j?.ok === false, `${url} was not refused`);
  }
});
check("/api/check-sites keeps no local address (SSRF)", async () => {
  const r = await post("/api/check-sites", JSON.stringify({ sites: [{ name: "Local", website: "localhost" }, { name: "Nip", website: "127.0.0.1.nip.io" }, { name: "Meta", website: "169.254.169.254" }] }));
  const j = r.json as { ok?: boolean; sites?: { ok: boolean }[] } | undefined;
  must(r.status >= 400 || (j?.ok === true && (j.sites ?? []).every((s) => !s.ok)), "a local address came back as a rival");
});
check("/api/geo/here answers without storing anything", async () => {
  const r = await fetch(`${base}/api/geo/here`);
  must(r.ok, `HTTP ${r.status}`);
  const j = (await r.json()) as { ok: boolean; city: string };
  must(typeof j.ok === "boolean" && typeof j.city === "string", "unexpected shape");
});
check("/api/site and /api/discover refuse local addresses (SSRF)", async () => {
  for (const [path, domain] of [["/api/site", "localhost"], ["/api/site", "127.0.0.1.nip.io"], ["/api/discover", "localhost"], ["/api/discover", "127.0.0.1.nip.io"]]) {
    const r = await post(path, JSON.stringify({ domain }));
    const j = r.json as { ok?: boolean; found?: unknown[] } | undefined;
    must(r.status >= 400 || j?.ok === false || (Array.isArray(j?.found) && j.found.length === 0), `${path} ${domain} was not refused`);
  }
});
if (withAi) {
  check("one real AI call works end to end (spends one free-tier request)", async () => {
    const r = await post("/api/llm", JSON.stringify({ task: "opener", tier: "cheap", noCache: true, input: { oneLiner: "AI code review for small teams", company: "Acme", evidence: ["Acme is hiring a QA engineer to build test automation."] } }));
    const j = r.json as { ok?: boolean; error?: string; meta?: { provider: string; model: string } };
    must(j?.ok === true, `AI call failed: ${j?.error ?? r.status} (the app still works in rules-only mode)`);
    console.log(`      answered by ${j.meta?.provider}/${j.meta?.model}`);
  });
}

async function main() {
  console.log(`Smoke test against ${base}`);
  let failed = 0;
  for (const [name, fn] of checks) {
    try { await fn(); console.log(`  ✓ ${name}`); } catch (e) { failed++; console.log(`  ✗ ${name}\n      ${e instanceof Error ? e.message : String(e)}`); }
  }
  console.log(failed ? `\n${failed} of ${checks.length} checks FAILED` : `\nall ${checks.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
main();
