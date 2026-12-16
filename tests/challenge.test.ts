import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { getDB } from "@/lib/db";
import { buildChallenge, CHALLENGE_AT } from "@/lib/rivals/challenge";
import { resolveBeliefs } from "@/lib/rivals/resolve";
import type { Analysis, Belief, Hypothesis } from "@/lib/types";

const hyp = (id: string, label: string, watch: string[]): Hypothesis => ({
  id, changeId: "c1", rivalId: "r1", label, explanation: `${label} explained`, source: "ai",
  tripwires: watch.map((d, i) => ({ id: `${id}-t${i}`, hypothesisId: id, rivalId: "r1", type: "keyword", params: { pattern: "x" }, windowDays: 30, description: d, createdAt: "2026-01-01T00:00:00Z", status: "armed" as const })),
});
const analysis = (): Analysis => ({ summary: "s", evidence: [], implications: [], questionsForFounder: [], model: "m", verifiedQuoteCount: 1, hypotheses: [hyp("a", "Moving upmarket", ["Enterprise features appear"]), hyp("b", "Price test", ["Price change reverted"]), hyp("c", "Rising costs", ["Another price increase"])] });
const belief = (confidence: number, outcome?: 0 | 1): Belief => ({ id: Math.random().toString(36), changeId: "x", hypothesisId: "a", confidence, createdAt: "2026-01-01T00:00:00Z", outcome });

describe("devil's advocate", () => {
  it("stays quiet below the line and when there is nothing to compare with", () => {
    expect(buildChallenge(analysis(), "a", CHALLENGE_AT - 0.05, [])).toBeNull();
    expect(buildChallenge(undefined, "a", 0.9, [])).toBeNull();
    const one = analysis(); one.hypotheses = [one.hypotheses[0]];
    expect(buildChallenge(one, "a", 0.9, [])).toBeNull();
  });
  it("shows the two strongest competitors with what the founder would see", () => {
    const c = buildChallenge(analysis(), "a", 0.85, [])!;
    expect(c.alternatives.map((x) => x.label)).toEqual(["Price test", "Rising costs"]);
    expect(c.alternatives[0].watch).toEqual(["Price change reverted"]);
    expect(c.history).toBeNull();
    expect(c.lowerTo).toBe(0.7);
  });
  it("a custom take is challenged against every hypothesis on the card", () => {
    expect(buildChallenge(analysis(), "custom", 0.9, [])!.alternatives.map((x) => x.label)).toEqual(["Moving upmarket", "Price test"]);
  });
  it("quotes the founder's own track record at that confidence, and only that bucket", () => {
    const past = [belief(0.85, 1), belief(0.9, 0), belief(0.8, 0), belief(0.6, 1)];
    const c = buildChallenge(analysis(), "a", 0.85, past)!;
    expect(c.history).toEqual({ range: "80–95%", n: 3, hitRate: 1 / 3 });
  });
  it("never offers a confidence below 50%", () => {
    expect(buildChallenge(analysis(), "a", 0.8, [])!.lowerTo).toBe(0.65);
    expect(buildChallenge(analysis(), "a", 0.95, [])!.lowerTo).toBe(0.8);
  });
});

describe("resolveBeliefs", () => {
  it("settles a call when a sibling tripwire fired, only once, and leaves custom takes alone", async () => {
    const db = getDB("demo");
    await Promise.all([db.beliefs.clear(), db.hypotheses.clear(), db.tripwires.clear()]);
    const hs = [hyp("a", "A", ["t1"]), hyp("b", "B", ["t2"])];
    await db.hypotheses.bulkPut(hs);
    await db.tripwires.bulkPut([{ ...hs[1].tripwires[0], status: "fired", firedAt: "2026-02-01T00:00:00Z" }, hs[0].tripwires[0]]);
    await db.beliefs.bulkPut([
      { ...belief(0.8), id: "picked-a", changeId: "c1", hypothesisId: "a" },
      { ...belief(0.7), id: "picked-b", changeId: "c1", hypothesisId: "b" },
      { ...belief(0.7), id: "mine", changeId: "c1", hypothesisId: "custom", customText: "my take" },
      { ...belief(0.7), id: "other-change", changeId: "c2", hypothesisId: "a" },
    ]);
    expect(await resolveBeliefs(db)).toBe(2);
    expect((await db.beliefs.get("picked-a"))!.outcome).toBe(0); // B was backed, not A
    expect((await db.beliefs.get("picked-b"))!.outcome).toBe(1);
    expect((await db.beliefs.get("mine"))!.outcome).toBeUndefined();
    expect((await db.beliefs.get("other-change"))!.outcome).toBeUndefined();
    expect(await resolveBeliefs(db)).toBe(0); // idempotent
  });
});
