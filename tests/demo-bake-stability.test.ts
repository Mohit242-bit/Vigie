// The promise behind the baked demo: whatever a judge decides along the way, every AI step of the demo story is answered from the
// pre-baked file (no keys, no network). The "bake" here uses a stub model; the real file is produced by `npm run bake:demo`.
import "fake-indexeddb/auto";
import { describe, it, expect, vi } from "vitest";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import { demoCacheKey, runTask, __resetGatewayState } from "@/lib/llm/gateway.server";
import { __setBaked, bakedCount, type BakedEntry } from "@/lib/llm/baked.server";
import { saveDecision } from "@/lib/store";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile } from "@/lib/types";
import type { Task, Tier } from "@/lib/llm/schemas";

const stubModel = (task: Task, input: { changes?: { alias: string }[] }) =>
  task === "triage"
    ? { results: (input.changes ?? []).map((c) => ({ id: c.alias, decision: "surface", category: "pricing", reason: "stub", confidence: 0.8 })) }
    : { summary: "stub", evidence: [], hypotheses: [
        { label: "A", explanation: "x", tripwires: [{ type: "keyword", params: { pattern: "SSO|SOC 2|enterprise" }, windowDays: 60, description: "enterprise appears" }] },
        { label: "B", explanation: "y", tripwires: [{ type: "page_revert", params: {}, windowDays: 30, description: "reverted" }] },
      ], implications: [], questionsForFounder: [], insufficientEvidence: false };

async function play(handle: (body: { task: Task; tier: Tier; input: never }) => Promise<unknown>, decide: boolean) {
  const db = getDB();
  await Promise.all([db.snapshots, db.changes, db.hypotheses, db.tripwires, db.llmCalls, db.decisions, db.beliefs, db.runs].map((t) => t.clear()));
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    if (String(input) !== "/api/llm") throw new Error("no network allowed");
    return Response.json(await handle(JSON.parse(String(init!.body))));
  }));
  const choices = ["ignore", "watch", "act"];
  for (let w = 0; w < DEMO_WEEKS; w++) {
    await runRivalsScan();
    if (!decide) continue;
    for (const c of await db.changes.where("status").equals("surfaced").toArray()) {
      await saveDecision({ lens: "rivals", itemId: c.id, choice: choices[w % 3], confidence: 0.6 });
      await db.changes.update(c.id, { status: "decided" });
    }
  }
  return db.llmCalls.toArray();
}

describe("baked demo answers", () => {
  it("cover every AI step of the story even when the judge decides differently", async () => {
    for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OLLAMA_BASE_URL", "GITHUB_MODELS_TOKEN"]) delete process.env[k];
    // 1. bake with a stub model, deciding nothing (this is what scripts/bake-demo-cache.ts does)
    const baked: Record<string, BakedEntry> = {};
    await play(async (b) => {
      const data = stubModel(b.task, b.input);
      baked[(await demoCacheKey(b.task, b.tier, b.input))!] = { data, meta: { provider: "stub", model: "stub-1", tokensIn: 100, tokensOut: 20 } };
      return { ok: true, data, meta: { provider: "stub", model: "stub-1", tokensIn: 100, tokensOut: 20, cached: false, attempts: 1, latencyMs: 1 } };
    }, false);
    const n = Object.keys(baked).length;
    expect(n).toBeGreaterThanOrEqual(8); // 4 triage + one analysis per surfaced change (8 when the model drops the two cosmetic changes)
    // 2. a judge plays it with other decisions, no provider, no network
    __resetGatewayState(); __setBaked(baked);
    expect(bakedCount()).toBe(n);
    const calls = await play((b) => runTask({ ...b, demo: true, ip: "judge" }), true);
    const ai = calls.filter((c) => c.provider !== "rules");
    expect(calls.filter((c) => c.provider === "rules")).toHaveLength(0);
    expect(ai).toHaveLength(n);
    expect(ai.every((c) => c.cached && c.provider === "stub")).toBe(true);
    __setBaked({});
  });
});
