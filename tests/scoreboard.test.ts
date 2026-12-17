import { describe, expect, it } from "vitest";
import { scoreboard, scoreboardLine } from "@/lib/rivals/scoreboard";
import { thinkingReport } from "@/lib/rivals/thinking";
import type { Belief, Change, Hypothesis } from "@/lib/types";

const hyp = (id: string, source: Hypothesis["source"] = "ai"): Hypothesis => ({ id, changeId: "", rivalId: "r", label: id, explanation: "", tripwires: [], source });
const change = (id: string, hyps: Hypothesis[]): Pick<Change, "id" | "analysis"> => ({ id, analysis: { summary: "", evidence: [], hypotheses: hyps, implications: [], questionsForFounder: [], model: "m", verifiedQuoteCount: 1 } });
const bel = (changeId: string, hypothesisId: string, outcome?: 0 | 1): Belief => ({ id: Math.random().toString(36), changeId, hypothesisId, confidence: 0.7, createdAt: "2026-12-01", outcome });

describe("You vs. the AI's first explanation", () => {
  const changes = [change("c1", [hyp("a1"), hyp("b1")]), change("c2", [hyp("a2"), hyp("b2")]), change("c3", [hyp("a3"), hyp("b3")]), change("c4", [hyp("lib4", "library"), hyp("b4")])];
  it("scores the founder's picks and the counterfactual of always taking the model's first explanation", () => {
    const beliefs = [
      bel("c1", "b1", 1), // founder beat the AI: their pick fired, the AI's first did not
      bel("c2", "a2", 1), // founder took the AI's first explanation and it held up
      bel("c3", "b3", 0), // founder missed; the AI's first explanation fired
    ];
    const s = scoreboard(beliefs, changes, [{ hypothesisId: "b1" }, { hypothesisId: "a2" }, { hypothesisId: "a3" }]);
    expect(s).toEqual({ settled: 3, you: 2, ai: 2, same: 1 });
    expect(scoreboardLine(s)).toMatch(/Level so far/);
  });
  it("leaves out open calls, the founder's own takes and cards built from the rules library", () => {
    const s = scoreboard([bel("c1", "b1"), bel("c2", "custom", 1), bel("c4", "b4", 1), bel("missing", "x", 1)], changes, [{ hypothesisId: "b4" }]);
    expect(s.settled).toBe(0);
    expect(scoreboardLine(s)).toBeNull();
  });
  it("says who is ahead in plain words", () => {
    expect(scoreboardLine({ settled: 3, you: 3, ai: 1, same: 0 })).toMatch(/your own judgement did better/);
    expect(scoreboardLine({ settled: 3, you: 1, ai: 2, same: 0 })).toMatch(/AI's first explanation did better/);
  });
});

describe("Gut call before the AI's read", () => {
  it("counts gut calls on rival cards and how many the evidence changed", () => {
    const r = thinkingReport([], [], [
      { lens: "rivals", choice: "act", gut: "act" }, { lens: "rivals", choice: "watch", gut: "act" }, { lens: "rivals", choice: "ignore" },
      { lens: "rivals", choice: "overturn" }, { lens: "opportunities", choice: "going", gut: undefined },
    ]);
    expect(r).toMatchObject({ rivalDecisions: 3, gut: 2, gutChanged: 1 });
  });
  it("nudges a founder who never makes the gut call", () => {
    const decisions = Array.from({ length: 4 }, () => ({ lens: "rivals" as const, choice: "watch" }));
    expect(thinkingReport([], [], decisions).nudges.join(" ")).toMatch(/gut call/);
  });
});
