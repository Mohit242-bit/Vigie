import { describe, expect, it } from "vitest";
import { shuffledOrder } from "@/lib/rivals/order";
import { thinkingReport } from "@/lib/rivals/thinking";
import type { Belief } from "@/lib/types";

const bel = (o: Partial<Belief>): Belief => ({ id: Math.random().toString(36), changeId: "c", hypothesisId: "h", confidence: 0.6, createdAt: "2026-12-01", ...o });

describe("shuffled explanation order", () => {
  it("is a permutation, stable for a key, and varies across keys", () => {
    const a = shuffledOrder(4, "chg_1");
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
    expect(shuffledOrder(4, "chg_1")).toEqual(a);
    const firsts = new Set(Array.from({ length: 40 }, (_, i) => shuffledOrder(4, `chg_${i}`)[0]));
    expect(firsts.size).toBeGreaterThan(2); // the model's first explanation is not always shown first
  });
  it("handles empty and single lists", () => {
    expect(shuffledOrder(0, "x")).toEqual([]);
    expect(shuffledOrder(1, "x")).toEqual([0]);
  });
});

describe("How you used the AI", () => {
  it("counts own takes, first-explanation picks, checks and put-backs", () => {
    const r = thinkingReport([
      bel({ modelRank: 0, shownRank: 2 }), bel({ modelRank: 0, shownRank: 0, challenge: "kept", confidence: 0.85 }),
      bel({ modelRank: 1, shownRank: 0, challenge: "lowered", confidence: 0.7 }), bel({ hypothesisId: "custom", customText: "they lost a big customer" }),
    ], [{ overturned: true }, { overturned: false }]);
    expect(r).toMatchObject({ calls: 4, ownTake: 1, rankedCalls: 3, agreedWithFirst: 2, challenged: 2, lowered: 1, putBack: 1, settled: 0, brier: null, overconfidencePts: null });
  });
  it("flags over-confidence from settled calls, with the real numbers", () => {
    const r = thinkingReport([
      bel({ confidence: 0.9, outcome: 0, modelRank: 0 }), bel({ confidence: 0.9, outcome: 1, modelRank: 1 }), bel({ confidence: 0.9, outcome: 0, modelRank: 2 }),
    ], []);
    expect(r.overconfidencePts).toBe(57); // 90% average confidence, 33% held up
    expect(r.nudges[0]).toMatch(/averaged 90% confidence but held up 33%/);
    expect(r.brier).not.toBeNull();
  });
  it("nudges a founder who always takes the AI's first explanation", () => {
    const r = thinkingReport(Array.from({ length: 5 }, () => bel({ modelRank: 0 })), [{ overturned: true }]);
    expect(r.nudges.some((n) => /first explanation in 5 of 5/.test(n))).toBe(true);
    expect(r.nudges.length).toBeLessThanOrEqual(2);
  });
  it("is quiet when there is nothing to say", () => {
    const r = thinkingReport([bel({ modelRank: 1 })], []);
    expect(r.nudges).toEqual([]);
  });
});
