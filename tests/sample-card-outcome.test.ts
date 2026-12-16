// The landing page tells a visitor how the demo settles their call on the sample card. Replay the shipped demo once per pick, with the
// app's own scan, decision and settling code, and check that the page says what the app does.
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import baked from "@/data/demo/llm-cache.json";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { decideChange } from "@/lib/rivals/decide";
import { DEMO_RIVALS, DEMO_SOURCES } from "@/lib/demoRivals";
import { __resetGatewayState, runTask } from "@/lib/llm/gateway.server";
import demo from "@/data/demo/workspace.json";
import type { Belief, FounderProfile } from "@/lib/types";
import { FIRED_AT_SCAN_5, SAMPLE_ANALYSIS, sampleOutcome } from "@/lib/landing/sampleCard";

const has = Object.keys((baked as { entries: Record<string, unknown> }).entries).length > 0;
const runs: Record<string, { belief?: Belief; firedAtScan5: string[]; decidedAtScan: number }> = {};

async function replay(label: string) {
  const db = getDB();
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS);
  await db.sources.bulkPut(DEMO_SOURCES);
  let decidedAtScan = 0, before: string[] = [];
  for (let scan = 1; scan <= 5; scan++) {
    if (scan === 5) before = (await db.tripwires.where("status").equals("fired").toArray()).map((t) => t.id);
    await runRivalsScan();
    const card = (await db.changes.toArray()).find((c) => c.analysis?.summary === SAMPLE_ANALYSIS.summary && c.status !== "decided");
    if (card) {
      const h = card.analysis!.hypotheses.find((x) => x.label === label)!;
      await decideChange(db, card.id, "watch", h.id, 0.7);
      decidedAtScan = scan;
    }
  }
  const fired = (await db.tripwires.where("status").equals("fired").toArray()).filter((t) => !before.includes(t.id)).map((t) => t.description);
  runs[label] = { belief: (await db.beliefs.toArray())[0], firedAtScan5: fired, decidedAtScan };
}

beforeAll(async () => {
  if (!has) return;
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY", "OLLAMA_BASE_URL", "GITHUB_MODELS_TOKEN"]) delete process.env[k];
  __resetGatewayState();
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    if (String(input) === "/api/llm") return Response.json(await runTask({ ...JSON.parse(String(init!.body)), demo: true, ip: "landing" }));
    throw new Error("no network allowed");
  }));
  for (const h of SAMPLE_ANALYSIS.hypotheses) await replay(h.label);
});

describe.skipIf(!has)("the landing page's sample card, played out in the demo", () => {
  it("appears at the third scan, and the fifth scan fires the two tripwires the page names", () => {
    for (const h of SAMPLE_ANALYSIS.hypotheses) {
      expect(runs[h.label].decidedAtScan).toBe(3);
      expect([...runs[h.label].firedAtScan5].sort()).toEqual([...FIRED_AT_SCAN_5].sort());
    }
  });

  it("settles each pick the way the page says", () => {
    for (const h of SAMPLE_ANALYSIS.hypotheses) {
      const b = runs[h.label].belief;
      expect(b?.outcome, h.label).toBe(sampleOutcome(h.id).heldUp ? 1 : 0);
    }
    expect(SAMPLE_ANALYSIS.hypotheses.map((h) => sampleOutcome(h.id).heldUp)).toEqual([true, false, true]); // Routine, Price test, Upmarket
  });
});
