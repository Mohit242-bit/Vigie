// Bake the model answers for the demo story:  npm run bake:demo   (add --force to ask the models again)
//
// Plays the eight simulated demo weeks through the real scan code, sends every AI request through the real gateway with your free keys,
// and stores each answer in data/demo/llm-cache.json. The hosted demo then answers from that file: zero AI calls and zero quota for
// every judge, with real model output (the file keeps which provider and model wrote each answer).
// Run it again whenever a prompt changes (the cache key includes the prompt version). Needs at least one free key in .env.local.
import "fake-indexeddb/auto";
import fs from "node:fs";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import { demoCacheKey, getGatewayStatus, runTask } from "@/lib/llm/gateway.server";
import type { BakedEntry } from "@/lib/llm/baked.server";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile } from "@/lib/types";

try { process.loadEnvFile(".env.local"); } catch { /* keys may come from the shell */ }
process.env.AI_DAILY_CALLS_PER_IP ??= "100000"; process.env.AI_DAILY_CALLS_GLOBAL ??= "100000";
const FORCE = process.argv.includes("--force");
const OUT = process.env.DEMO_CACHE_OUT ?? "data/demo/llm-cache.json";
const bakedAt = new Date().toISOString().slice(0, 10);

const entries: Record<string, BakedEntry> = {};
const stats = { calls: 0, live: 0, reused: 0, failed: 0, tokensIn: 0, tokensOut: 0, byModel: new Map<string, number>() };

async function main() {
  const status = await getGatewayStatus();
  const ready = status.lanes.filter((l) => l.state === "ready");
  console.log(`AI lanes ready: ${ready.length} (${[...new Set(ready.map((l) => l.provider))].join(", ") || "none"})`);
  if (!ready.length) { console.error("No free AI key found. Put at least GROQ_API_KEY or GEMINI_API_KEY in .env.local, then run again."); process.exit(1); }

  // The scan code calls fetch("/api/llm"); answer it with the real gateway, in-process. Everything else (the providers) goes out normally.
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.endsWith("/api/llm") || url.startsWith("http")) return realFetch(input, init);
    const body = JSON.parse(String(init?.body));
    stats.calls++;
    const ask = () => runTask({ task: body.task, tier: body.tier, input: body.input, demo: true, noCache: FORCE, ip: "bake" });
    let r = await ask();
    // The free tiers meter tokens per minute. Waiting for a free slot is polite and cheap: this script runs once.
    for (let i = 0; !r.ok && r.retryAfterSec && r.retryAfterSec <= 180 && i < 4; i++) {
      const wait = r.retryAfterSec + 2;
      console.log(`  (every free model is busy for a moment; waiting ${wait}s for a free slot)`);
      await new Promise((res) => setTimeout(res, wait * 1000));
      r = await ask();
    }
    if (r.ok) {
      const key = await demoCacheKey(body.task, body.tier, body.input);
      if (key) entries[key] = { data: r.data, meta: { provider: r.meta.provider, model: r.meta.model, tokensIn: r.meta.tokensIn, tokensOut: r.meta.tokensOut }, bakedAt };
      if (r.meta.source === "baked") stats.reused++; else { stats.live++; stats.tokensIn += r.meta.tokensIn; stats.tokensOut += r.meta.tokensOut; }
      stats.byModel.set(`${r.meta.provider}/${r.meta.model}`, (stats.byModel.get(`${r.meta.provider}/${r.meta.model}`) ?? 0) + 1);
      console.log(`  ${body.task} (${body.tier}) → ${r.meta.provider}/${r.meta.model}${r.meta.source === "baked" ? " [already baked]" : ""}`);
    } else {
      stats.failed++;
      console.log(`  ${body.task} (${body.tier}) → FAILED: ${r.error}${r.detail ? ` (${r.detail})` : ""}${r.retryAfterSec ? `, retry in ~${Math.ceil(r.retryAfterSec / 60)} min` : ""}`);
    }
    return Response.json(r);
  }) as typeof fetch;

  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  for (let w = 0; w < DEMO_WEEKS; w++) {
    console.log(`Week ${w}`);
    await runRivalsScan();
  }

  // Does the story still pay off with these tripwires? (They are written by the models, so a fresh bake can differ.)
  const fired = await db.tripwires.where("status").equals("fired").toArray();
  const byDay = new Map<string, number>();
  for (const t of fired) byDay.set((t.firedAt ?? "").slice(0, 10), (byDay.get((t.firedAt ?? "").slice(0, 10)) ?? 0) + 1);
  console.log(`\nPayoff check: tripwires fired on ${byDay.size} simulated day(s)${[...byDay].map(([d, c]) => ` ${d} (${c})`).join(",")}.`);
  if (byDay.size < 3) console.log("  The demo promises three payoffs. Run again with --force for a fresh set of tripwires, or adjust the story in lib/demoRivals.ts.");

  const n = Object.keys(entries).length;
  if (n) fs.writeFileSync(OUT, JSON.stringify({ version: 1, bakedAt, note: "Pre-baked model outputs for the canned demo workspace. Regenerate with `npm run bake:demo` after changing prompts.", entries }, null, 1) + "\n");
  console.log(`\nBaked ${n} answers into ${OUT}${stats.failed ? ` (${stats.failed} request(s) failed and fell back to rules: run again later to fill them in)` : ""}.`);
  console.log(`This story costs ${stats.live} live AI calls (${stats.tokensIn} tokens in, ${stats.tokensOut} out) the first time and ${stats.calls} cache lookups after that. Models: ${[...stats.byModel].map(([m, c]) => `${m} ×${c}`).join(", ") || "none"}.`);
  process.exit(stats.failed ? 2 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
