// Print which tripwires fire in which simulated week. A dev aid for editing lib/demoRivals.ts or after a re-bake:
//   npx tsx scripts/story-trace.ts           plays the story from the shipped demo cache (data/demo/llm-cache.json), no network
//   RULES=1 npx tsx scripts/story-trace.ts   plays it with no AI at all (the rules-only fallback hypotheses)
import "fake-indexeddb/auto";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import { runTask } from "@/lib/llm/gateway.server";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile } from "@/lib/types";

async function main() {
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OLLAMA_BASE_URL", "GITHUB_MODELS_TOKEN"]) delete process.env[k];
  const rulesOnly = !!process.env.RULES;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) !== "/api/llm") throw new Error("no network allowed");
    if (rulesOnly) return Response.json({ ok: false, error: "all_providers_failed" });
    return Response.json(await runTask({ ...JSON.parse(String(init?.body)), demo: true, ip: "trace" }));
  }) as typeof fetch;

  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  console.log(rulesOnly ? "Rules-only path (no AI)" : "Shipped demo cache");
  const seen = new Set<string>();
  for (let w = 0; w < DEMO_WEEKS; w++) {
    await runRivalsScan();
    const fired = (await db.tripwires.where("status").equals("fired").toArray()).filter((t) => !seen.has(t.id));
    fired.forEach((t) => seen.add(t.id));
    console.log(`scan ${w + 1}: ${fired.length ? fired.map((t) => `FIRED [${t.rivalId.slice(8)}] ${t.type} ${JSON.stringify(t.params)} "${t.description}"`).join("\n        ") : "-"}`);
  }
}
async function cards() {
  const db = getDB();
  console.log("\nWhat each analysed card shows (verified quotes / quotes, and where its explanations came from):");
  for (const c of (await db.changes.toArray()).filter((x) => x.analysis).sort((a, b) => a.toAt.localeCompare(b.toAt))) {
    const a = c.analysis!;
    console.log(`  ${c.toAt.slice(0, 10)} ${c.rivalId.slice(8)}/${c.sourceType}: ${a.model}, quotes ${a.verifiedQuoteCount}/${a.evidence.length}; ${a.hypotheses.map((h) => `${h.source}: ${h.label}`).join(" | ")}`);
    if (process.env.QUOTES) {
      for (const e of a.evidence) console.log(`      ${e.verified ? "ok  " : "MISS"} (${e.side}) ${JSON.stringify(e.quote)}`);
      for (const h of c.hunks) console.log(`      diff  - ${JSON.stringify(h.before)}  + ${JSON.stringify(h.after)}`);
    }
  }
}
main().then(cards).catch((e) => { console.error(e); process.exit(1); });
