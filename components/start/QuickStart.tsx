"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { activeWorkspace, getDB, setWorkspace } from "@/lib/db";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { newId } from "@/lib/ids";
import { cleanDomain } from "@/lib/api";
import { runRivalsScan } from "@/lib/run/scan";
import { extractPricePoints } from "@/lib/engine/prices";
import { rubricFromProfile } from "@/lib/customers/rubricFromProfile";
import { Btn, Card } from "@/components/ui/bits";
import type { FounderProfile, SourceType } from "@/lib/types";

type Step = "site" | "you" | "rivals" | "scan" | "done";
interface Disc { ok: boolean; domain: string; found: { type: SourceType; url: string }[]; ats: { kind: "greenhouse" | "lever" | "ashby"; slug: string; count: number }[]; error?: string }
interface Row { domain: string; state: "finding" | "found" | "none" | "error" | "known"; pages?: string }
interface RivalResult { name: string; pages: number; entries: { date: string; title: string }[]; prices: number; pricing: boolean }
interface Result { seconds: number; read: number; need: number; filtered: number; rivals: RivalResult[] }

const STEPS = ["You", "Your rivals", "First scan"] as const;
const field = "w-full rounded-xl border border-ink/[0.13] bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-soft/70 focus:border-brass-bright/60 focus:outline-none";
const nameFromDomain = (d: string) => { const l = d.replace(/^www\./, "").split(".")[0]; return l.charAt(0).toUpperCase() + l.slice(1); };
const ERR: Record<string, string> = { blocked_robots: "the site asks robots not to read it", private_address: "that address is not public", timeout: "it took too long to answer", too_large: "the page is too large" };
const why = (e?: string) => (e && ERR[e]) ?? (e?.startsWith("http_") ? `it answered ${e.slice(5)}` : "it could not be read");
const shortDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** The city in the browser's time zone ("Europe/Paris" → "Paris"): a first guess the founder can change. */
function cityFromTimeZone(): string {
  try {
    const c = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ") ?? "";
    return ({ Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Kiev: "Kyiv", UTC: "" } as Record<string, string>)[c] ?? c;
  } catch { return ""; }
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Big = ({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className={`group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-lamp px-6 text-[15px] font-semibold text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_14px_32px_-14px_rgba(242,165,65,0.75)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-lamp-2 disabled:cursor-wait disabled:opacity-70 ${p.className ?? ""}`}>{children}</button>
);

/** The front door for a real founder: your site, your rivals, then a first scan that already shows something real. */
export function QuickStart() {
  const [step, setStep] = useState<Step>("site");
  const [site, setSite] = useState("");
  const [f, setF] = useState({ startupName: "", oneLiner: "", productDescription: "", tags: "", icp: "", city: "", online: true });
  const [rivals, setRivals] = useState(["", "", ""]);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [known, setKnown] = useState(false);

  useEffect(() => {
    // A real scan belongs in the founder's own workspace, never in the demo's.
    if (activeWorkspace() === "demo") { setWorkspace("live"); window.location.reload(); return; }
    const q = new URLSearchParams(window.location.search).get("site");
    void getDB().profile.get("me").then((p) => {
      if (p) {
        setF({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: p.sectorTags.join(", "), icp: p.icpText, city: p.home.city, online: p.acceptOnline });
        setKnown(true);
      } else setF((x) => ({ ...x, city: cityFromTimeZone() }));
      if (q) { setSite(q); void readSite(q); } else if (p) setStep("rivals");
    });
  }, []);

  async function readSite(raw: string) {
    const d = cleanDomain(raw);
    if (!d) return setErr("That doesn't look like a website. Try yourstartup.com");
    setErr(""); setBusy(true);
    try {
      const j = await (await fetch("/api/site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: d }) })).json();
      if (j.ok) setF((x) => ({ ...x, startupName: j.profile.startupName, oneLiner: j.profile.oneLiner, productDescription: j.profile.productDescription, tags: j.profile.sectorTags.join(", "), icp: j.profile.icpText }));
      else { setF((x) => ({ ...x, startupName: nameFromDomain(d), oneLiner: "", productDescription: "", icp: "" })); setErr(`Couldn't read ${d}: ${why(j.error)}. Fill in the rest below.`); }
    } catch { setErr("Network error. Fill it in below instead."); }
    setBusy(false); setStep("you");
  }

  async function saveYou() {
    if (!f.startupName.trim() || !f.oneLiner.trim()) return setErr("Add your startup's name and a line on what it does.");
    if (!f.city.trim()) return setErr("Add your home city: Vigie uses it to rank in-person events.");
    setErr(""); setBusy(true);
    try {
      const j = await (await fetch(`/api/geo/resolve?q=${encodeURIComponent(f.city.trim())}`)).json();
      if (!(j.ok && j.confidence === "city" && j.lat != null)) { setErr(`Couldn't place "${f.city}". Try the nearest big city.`); return; }
      const db = getDB();
      const prev = await db.profile.get("me");
      const p: FounderProfile = {
        id: "me", startupName: f.startupName.trim(), oneLiner: f.oneLiner.trim(), productDescription: (f.productDescription || f.oneLiner).trim(),
        sectorTags: f.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
        stage: prev?.stage ?? "pre-seed", isStudentFounder: prev?.isStudentFounder ?? false,
        home: { city: j.city, state: j.state ?? "", countryCode: j.countryCode, lat: j.lat, lon: j.lon },
        goalPreset: prev?.goalPreset ?? "find_customers", acceptOnline: f.online, monthlyEventHours: prev?.monthlyEventHours ?? 12,
        icpText: (f.icp || f.oneLiner).trim(), manualMinutesPerWeek: prev?.manualMinutesPerWeek ?? 150,
      };
      await db.profile.put(p);
      if (!(await db.rubric.get("current"))) await db.rubric.put({ ...DEFAULT_RUBRIC, id: "current" });
      // The Customers checklist from the founder's own words, built while they type their rivals.
      void rubricFromProfile(db, p).catch(() => {});
      setKnown(true); setStep("rivals");
    } catch { setErr("Network error. Try again."); }
    finally { setBusy(false); }
  }

  async function scanMarket() {
    const domains = [...new Set(rivals.map((r) => cleanDomain(r)).filter((d): d is string => !!d))];
    if (!domains.length) return setErr("Add at least one rival's website, for example linear.app");
    const t0 = Date.now();
    const db = getDB();
    setErr(""); setStep("scan"); setStatus("Finding their pricing, changelog and careers pages…");
    const tracked = await db.rivals.toArray();
    setRows(domains.map((d) => ({ domain: d, state: tracked.some((r) => r.domain === d) ? "known" : "finding" })));
    const setRow = (d: string, r: Partial<Row>) => setRows((all) => all.map((x) => (x.domain === d ? { ...x, ...r } : x)));
    const found = await Promise.all(domains.map(async (d): Promise<Disc | null> => {
      if (tracked.some((r) => r.domain === d)) return null;
      try {
        const j: Disc = await (await fetch("/api/discover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: d }) })).json();
        if (!j.ok) { setRow(d, { state: "error", pages: why(j.error) }); return null; }
        const LABEL: Record<string, string> = { homepage: "home page", jobs: "careers page" };
        const pages: string[] = [...new Set(j.found.map((p) => p.type))].map((t) => LABEL[t] ?? t);
        for (const a of j.ats) pages.push(`${a.count} open roles`);
        setRow(d, pages.length ? { state: "found", pages: pages.join(", ") } : { state: "none", pages: "no readable pages: the site may need a full browser" });
        return j;
      } catch { setRow(d, { state: "error", pages: "network error" }); return null; }
    }));
    for (const j of found) {
      if (!j || (!j.found.length && !j.ats.length)) continue;
      const id = newId("rv");
      await db.rivals.add({ id, name: nameFromDomain(j.domain), domain: j.domain });
      for (const p of j.found) await db.sources.add({ id: newId("src"), rivalId: id, type: p.type, url: p.url, engine: "builtin", enabled: true, status: "ok" });
      for (const a of j.ats) await db.sources.add({ id: newId("src"), rivalId: id, type: "jobs", url: `https://${j.domain}/careers`, engine: "builtin", ats: { kind: a.kind, slug: a.slug }, enabled: true, status: "ok" });
    }
    if (!(await db.sources.count())) {
      setStatus(""); setStep("rivals");
      return setErr("Vigie couldn't read a page on those sites. Try another rival, or the site's own domain (not a link shortener).");
    }
    try {
      const run = await runRivalsScan((p) => setStatus(`${p.step}${p.detail ? " · " + p.detail.replace(/^https?:\/\//, "") : ""}`));
      const all = await db.rivals.toArray();
      const sources = await db.sources.toArray();
      const changes = await db.changes.toArray();
      const out: RivalResult[] = [];
      for (const r of all.filter((x) => domains.includes(x.domain))) {
        const mine = sources.filter((s) => s.rivalId === r.id);
        const pricing = mine.find((s) => s.type === "pricing");
        const snap = pricing ? (await db.snapshots.where("sourceId").equals(pricing.id).sortBy("fetchedAt")).pop() : undefined;
        out.push({
          name: r.name, pages: mine.length, pricing: !!pricing,
          entries: changes.filter((c) => c.rivalId === r.id && c.basis === "dated_entries").flatMap((c) => c.entries ?? []),
          prices: snap ? extractPricePoints(snap.lines).filter((p) => p.amount > 0).length : 0,
        });
      }
      const filtered = changes.filter((c) => c.status === "rule_rejected" || c.status === "ai_rejected").length;
      setResult({ seconds: Math.round((Date.now() - t0) / 1000), read: run.counters.read, need: run.counters.needYou, filtered, rivals: out });
      setStep("done");
    } catch (e) {
      setStep("rivals"); setErr(e instanceof Error ? e.message : "The scan failed. Try again in a minute.");
    }
    setStatus("");
  }

  const at = step === "site" || step === "you" ? 0 : step === "rivals" ? 1 : 2;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-soft">Your own market, live</p>
      <h1 className="font-display mt-3 text-[2.6rem] leading-[1.02] text-ink sm:text-[3.1rem]">Scan your market</h1>
      <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-ink-soft">
        Vigie reads your site, then your rivals&apos; public pages, and shows what they shipped and what they charge, with every quote checked on the page. Free, no sign-up. Results stay in this browser.
      </p>

      <ol className="mb-6 mt-7 grid grid-cols-3 gap-3" aria-label={`Step ${at + 1} of 3`}>
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= at ? "bg-brass-bright" : "bg-ink/[0.1]"}`} />
            <span className={`mt-2 block text-[12.5px] ${i === at ? "font-medium text-ink" : "text-ink-soft"}`}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>

      {step === "site" && (
        <form onSubmit={(e) => { e.preventDefault(); void readSite(site); }} data-testid="start-site">
          <label htmlFor="start-site" className="mb-2 block text-[14px] font-medium text-ink">Your startup&apos;s website</label>
          <div className="flex flex-col gap-2 rounded-[22px] border border-ink/[0.14] bg-white p-2 shadow-[0_24px_60px_-30px_rgba(242,165,65,0.35)] focus-within:border-brass-bright/60 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center">
              <span className="pl-3 font-mono text-[14px] text-ink-soft" aria-hidden>https://</span>
              <input id="start-site" autoFocus inputMode="url" autoComplete="url" spellCheck={false} value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourstartup.com"
                className="min-w-0 flex-1 bg-transparent px-1.5 py-3 text-[16px] text-ink placeholder:text-ink-soft/60 focus:outline-none" />
            </div>
            <Big type="submit" disabled={busy}>{busy ? "Reading your site…" : <>Read my site <Arrow /></>}</Big>
          </div>
          {err && <p role="alert" className="mt-3 text-[14px] text-coral">{err}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-ink-soft">
            <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setStep("you"); }}>No website yet? Describe it instead</button>
            <Link href="/demo" className="underline underline-offset-4 hover:text-ink">Just looking? Play the eight-week demo</Link>
          </div>
          <ul className="mt-8 grid gap-3 text-[13.5px] leading-relaxed text-ink-soft sm:grid-cols-3">
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">1. Your profile</span>Read from your homepage, with no AI call. You check every field.</li>
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">2. Your rivals</span>Vigie finds their pricing, changelog and careers pages by itself.</li>
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">3. A first scan</span>What they shipped in the last 30 days, for you to call. Prices on file.</li>
          </ul>
        </form>
      )}

      {step === "you" && (
        <Card>
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void saveYou(); }} data-testid="start-you">
            <p className="text-[14px] text-ink-soft">{f.startupName ? <>Here is what your site says. <span className="text-ink">Fix anything that is off.</span></> : "Tell Vigie about your startup."}</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Startup name</span><input className={field} value={f.startupName} onChange={(e) => setF({ ...f, startupName: e.target.value })} placeholder="e.g. CodePilot Labs" /></label>
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Sector tags</span><input className={field} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="ai, devtools, saas" /></label>
            </div>
            <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">What it does, for whom</span><textarea rows={2} className={field} value={f.oneLiner} onChange={(e) => setF({ ...f, oneLiner: e.target.value })} placeholder="e.g. AI code review for small engineering teams" /></label>
            <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Your ideal customer</span><input className={field} value={f.icp} onChange={(e) => setF({ ...f, icp: e.target.value })} placeholder="e.g. Seed-stage software teams of 5 to 50 engineers" /><span className="mt-1.5 block text-[12.5px] text-ink-soft">Customers uses it to find companies hiring for the problem you solve. Leave it empty to use the line above.</span></label>
            <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Home city</span><input className={field} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="e.g. Paris" /><span className="mt-1.5 block text-[12.5px] text-ink-soft">Guessed from your time zone. For distances to in-person events.</span></label>
              <label className="mb-7 flex items-center gap-2.5 text-[14px] text-ink"><input type="checkbox" className="h-4 w-4" checked={f.online} onChange={(e) => setF({ ...f, online: e.target.checked })} /> Online events too</label>
            </div>
            {err && <p role="alert" className="text-[14px] text-coral">{err}</p>}
            <div className="flex items-center gap-3 pt-1">
              <Btn type="button" variant="ghost" onClick={() => { setErr(""); setStep("site"); }}>Back</Btn>
              <Big type="submit" disabled={busy} className="ml-auto">{busy ? "Saving…" : <>Next: your rivals <Arrow /></>}</Big>
            </div>
          </form>
        </Card>
      )}

      {step === "rivals" && (
        <Card>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void scanMarket(); }} data-testid="start-rivals">
            <div>
              <p className="text-[16px] font-medium text-ink">Who do you compete with?</p>
              <p className="mt-1 text-[14px] text-ink-soft">Up to three websites. Vigie looks for their pricing, changelog and careers pages and reads them now.</p>
            </div>
            {rivals.map((r, i) => (
              <label key={i} className="flex items-center gap-3">
                <span className="w-5 shrink-0 text-right font-mono text-[12px] text-ink-soft">{i + 1}</span>
                <input className={field} value={r} inputMode="url" spellCheck={false} autoFocus={i === 0} aria-label={`Rival ${i + 1} website`}
                  onChange={(e) => setRivals(rivals.map((x, k) => (k === i ? e.target.value : x)))} placeholder={["e.g. linear.app", "e.g. notion.com", "optional"][i]} />
              </label>
            ))}
            {rivals.every((r) => !r.trim()) && (
              <p className="text-[13px] text-ink-soft">Just trying it? <button type="button" data-testid="start-example" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setRivals(["linear.app", "notion.com", ""]); }}>Use Linear and Notion</button>: both date their changelogs, so the first scan has something to show.</p>
            )}
            {err && <p role="alert" className="text-[14px] text-coral">{err}</p>}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {known && <p className="text-[13px] text-ink-soft">For <span className="text-ink">{f.startupName}</span>. <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setStep("you"); }}>Edit</button></p>}
              <Big type="submit" className="ml-auto">Scan my market <Arrow /></Big>
            </div>
          </form>
        </Card>
      )}

      {step === "scan" && (
        <Card aria-live="polite" data-testid="start-scan">
          <div className="flex items-center gap-3">
            <span className="relative grid h-9 w-9 place-items-center"><span className="absolute inset-0 animate-ping rounded-full bg-brass-bright/20" /><span className="h-2.5 w-2.5 rounded-full bg-brass-bright" /></span>
            <p className="text-[16px] font-medium text-ink">Scanning your market</p>
          </div>
          <ul className="mt-4 space-y-2.5">
            {rows.map((r) => (
              <li key={r.domain} className="flex items-start gap-3 text-[14px]">
                <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${r.state === "found" || r.state === "known" ? "bg-kelp" : r.state === "finding" ? "animate-pulse bg-brass-bright" : "bg-coral"}`} />
                <span className="min-w-0"><span className="font-medium text-ink">{r.domain}</span>{" "}
                  <span className="text-ink-soft">{r.state === "finding" ? "finding its pages…" : r.state === "known" ? "already watched" : r.pages}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-4 min-h-[1.25rem] text-[13px] text-ink-soft"><span className="scan-bar mr-2 inline-block h-1 w-16 overflow-hidden rounded-full bg-ink/10 align-middle" />{status}</p>
          <p className="mt-2 text-[12.5px] text-ink-soft">Real pages, read now: this takes 20 to 60 seconds. Only what changed reaches the AI.</p>
        </Card>
      )}

      {step === "done" && result && (
        <div data-testid="start-done">
          <Card className="border-kelp/30">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-kelp">First scan done · {result.seconds} s</p>
            <p className="font-display mt-2 text-[2rem] leading-tight text-ink">
              {result.need > 0 ? `${result.need} ${result.need === 1 ? "change needs" : "changes need"} your call.` : "Nothing needs your call yet."}
            </p>
            <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">
              Read {result.read} live {result.read === 1 ? "page" : "pages"}.{result.filtered > 0 ? ` ${result.filtered} ${result.filtered === 1 ? "change was" : "changes were"} filtered out, each with its reason in the Decision log.` : ""}
            </p>
            <ul className="mt-5 divide-y divide-ink/[0.07] border-y border-ink/[0.07]">
              {result.rivals.map((r) => (
                <li key={r.name} className="py-3.5">
                  <p className="text-[15px] font-medium text-ink">{r.name} <span className="font-mono text-[12px] font-normal text-ink-soft">· {r.pages} {r.pages === 1 ? "page" : "pages"} watched</span></p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">
                    {r.entries.length ? <>Shipped lately: {r.entries.slice(0, 3).map((e) => `${e.title || "an update"} (${shortDate(e.date)})`).join(" · ")}{r.entries.length > 3 ? ` and ${r.entries.length - 3} more` : ""}.</> : "No dated changelog entries in the last 30 days."}
                    {" "}{r.pricing ? (r.prices ? `${r.prices} prices on file from its pricing page.` : "Its pricing page shows no readable prices.") : "No pricing page found."}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/" className="group inline-flex h-12 items-center gap-2 rounded-full bg-lamp px-6 text-[15px] font-semibold text-night">Open my brief <Arrow /></Link>
              <Link href="/rivals" className="text-[14px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">See each rival</Link>
            </div>
          </Card>
          <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">From next week, Vigie compares each whole page with this scan, so price changes and new plans show up too. Events and Customers are already filled in from your profile.</p>
        </div>
      )}
    </div>
  );
}
