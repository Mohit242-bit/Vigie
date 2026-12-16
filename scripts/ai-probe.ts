// Check your free AI keys before the judges do:  npm run ai:probe
// Sends one tiny request to every lane (provider + model) that your keys unlock, and tells you which ones work, what capacity that
// adds up to, and what to pin with GROQ_MODEL_DEEP-style variables if a model was renamed. Costs about one request per lane.
import { getGatewayStatus, runTask } from "@/lib/llm/gateway.server";

try { process.loadEnvFile(".env.local"); } catch { /* keys may come from the shell */ }
process.env.AI_DAILY_CALLS_PER_IP ??= "100000"; process.env.AI_DAILY_CALLS_GLOBAL ??= "100000";

const pad = (s: string, n: number) => (s.length >= n ? s : s + " ".repeat(n - s.length));

async function main() {
  const status = await getGatewayStatus();
  const configured = Object.entries(status.providers).filter(([, v]) => v).map(([k]) => k);
  console.log(`Providers with a key: ${configured.join(", ") || "none"}\n`);
  if (!configured.length) { console.log("No keys found. Add GROQ_API_KEY and GEMINI_API_KEY (both free, no card) to .env.local. See README → AI capacity."); process.exit(1); }

  const results: { lane: string; provider: string; model: string; ok: boolean; note: string; rpd: number | null; group?: string }[] = [];
  for (const lane of status.lanes) {
    process.stdout.write(`${pad(lane.id, 26)} ${pad(lane.model, 34)} `);
    const t = Date.now();
    const r = await runTask({
      task: "opener", tier: "cheap", noCache: true, ip: "probe", onlyLane: lane.id,
      input: { oneLiner: "AI code review for small teams", company: "Acme", evidence: ["Acme is hiring a QA engineer to build test automation."] },
    });
    const note = r.ok ? `ok  ${((Date.now() - t) / 1000).toFixed(1)}s  ${r.meta.tokensIn + r.meta.tokensOut} tokens` : `FAILED  ${r.detail ?? r.error}`;
    console.log(note);
    results.push({ lane: lane.id, provider: lane.provider, model: lane.model, ok: r.ok, note, rpd: lane.dailyBudget, group: lane.id.startsWith("openrouter/") ? "openrouter" : lane.id.startsWith("github/") ? "github" : undefined });
    await new Promise((res) => setTimeout(res, 1300)); // stay well under every per-minute limit
  }

  const good = results.filter((r) => r.ok);
  const pools = new Map<string, number>();
  for (const r of good) pools.set(r.group ?? r.lane, Math.max(pools.get(r.group ?? r.lane) ?? 0, r.rpd ?? 0));
  const perDay = [...pools.values()].reduce((a, b) => a + b, 0);
  const providers = new Set(good.map((r) => r.provider));
  console.log(`\n${good.length}/${results.length} lanes work, across ${providers.size} provider(s): about ${perDay.toLocaleString()} AI calls a day (soft budgets).`);
  const bad = results.filter((r) => !r.ok);
  for (const b of bad) {
    if (/model not found|not offered/.test(b.note)) console.log(`  ${b.lane}: the model id looks wrong or retired. List ids with your provider's /models endpoint and pin one, e.g. ${b.provider.toUpperCase()}_MODEL_DEEP=<id> in .env.local.`);
    else if (/key rejected/.test(b.note)) console.log(`  ${b.provider}: the key was rejected. Check ${b.provider.toUpperCase()}_API_KEY for typos or extra spaces.`);
    else if (/daily/.test(b.note)) console.log(`  ${b.lane}: today's free quota is already spent (it resets daily). That is fine; the gateway routes around it.`);
  }
  if (good.length >= 3 && providers.size >= 2) console.log("\nVerdict: READY. Several independent lanes work, so one provider running dry will not stop the demo.");
  else if (good.length >= 1) console.log("\nVerdict: WORKS BUT THIN. Add a second provider key (OpenRouter free, or GitHub Models; Gemini is optional) so one provider running dry cannot take the AI offline. The demo story still runs from baked answers.");
  else console.log("\nVerdict: NO WORKING LANE. Fix the keys above. The app still works in rules-only mode, and the baked demo story needs no AI at all.");
  process.exit(good.length ? 0 : 2);
}
main().catch((e) => { console.error(e); process.exit(1); });
