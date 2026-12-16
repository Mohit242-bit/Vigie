// The shipped demo cache (data/demo/llm-cache.json, produced by `npm run bake:demo` with real free-tier models) must carry the whole
// story by itself: no AI provider configured, no network, a judge deciding along the way. Skipped until the file has been baked.
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import baked from "@/data/demo/llm-cache.json";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { decideChange } from "@/lib/rivals/decide";
import { brier } from "@/lib/rivals/calibration";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import { __resetGatewayState, runTask } from "@/lib/llm/gateway.server";
import demo from "@/data/demo/workspace.json";
import type { Belief, FounderProfile } from "@/lib/types";

const entries = (baked as { entries: Record<string, { meta: { provider: string; model: string } }> }).entries;
const has = Object.keys(entries).length > 0;
const firedAfter: { desc: string; firedAt?: string }[][] = [];
const settled: Belief[] = [];
let network = 0, aiCalls = 0;
const calls: { provider: string; cached: boolean }[] = [];

beforeAll(async () => {
  if (!has) return;
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OLLAMA_BASE_URL", "GITHUB_MODELS_TOKEN"]) delete process.env[k];
  __resetGatewayState();
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    if (String(input) === "/api/llm") { aiCalls++; return Response.json(await runTask({ ...JSON.parse(String(init!.body)), demo: true, ip: "judge" })); }
    network++; throw new Error("no network allowed");
  }));
  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  for (let w = 0; w < DEMO_WEEKS; w++) {
    await runRivalsScan();
    for (const c of await db.changes.where("status").anyOf("surfaced", "overturned").toArray()) await decideChange(db, c.id, "watch", c.analysis!.hypotheses[0].id, 0.7);
    firedAfter.push((await db.tripwires.where("status").equals("fired").toArray()).map((t) => ({ desc: t.description, firedAt: t.firedAt })));
  }
  settled.push(...(await db.beliefs.toArray()).filter((b) => b.outcome != null));
  calls.push(...(await db.llmCalls.toArray()));
});

describe.skipIf(!has)("the shipped demo cache carries the story alone", () => {
  it("answers every AI step from the cache: no network, no rules fallback", () => {
    expect(network).toBe(0);
    expect(aiCalls).toBeGreaterThanOrEqual(Object.keys(entries).length);
    expect(calls.filter((c) => c.provider === "rules")).toHaveLength(0);
    expect(calls.every((c) => c.cached)).toBe(true);
  });
  it("was written by free-tier models only, and says which", () => {
    for (const e of Object.values(entries)) expect(["groq", "gemini", "openrouter", "github", "ollama"]).toContain(e.meta.provider);
  });
  it("still produces the three payoffs with the models' own tripwires", () => {
    const payoffWeeks = firedAfter.map((f, w) => (f.length > (firedAfter[w - 1]?.length ?? 0) ? w : -1)).filter((w) => w >= 0);
    expect(payoffWeeks).toEqual([4, 6, 7]);
    // the week-2 price rise armed two plan tripwires and both see the new plan in week 4, so four fire over three payoff weeks
    expect(firedAfter[DEMO_WEEKS - 1]).toHaveLength(4);
  });
  it("settles three calls, so the calibration meter appears", () => {
    expect(settled.length).toBe(3);
    expect(brier(settled)).not.toBeNull();
  });
});
