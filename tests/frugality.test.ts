import { describe, expect, it } from "vitest";
import { compact, computeFrugality, NAIVE_ANSWER_TOKENS, NAIVE_PROMPT_TOKENS, tokensOfLines } from "@/lib/frugality";
import type { Change, LLMCall, Run, Snapshot } from "@/lib/types";

const run = (read: number, status: Run["status"] = "done"): Run => ({ id: `r${read}${status}`, startedAt: "2026-10-05", lenses: ["rivals"], status, counters: { read, kept: 0, needYou: 0 }, steps: [] });
const snap = (sourceId: string, fetchedAt: string, text: string, valid = true): Snapshot => ({ id: sourceId + fetchedAt, sourceId, fetchedAt, hash: fetchedAt, lines: [text], valid });
const change = (status: Change["status"]) => ({ id: Math.random().toString(36), status }) as Change;
const call = (o: Partial<LLMCall>): LLMCall => ({ id: Math.random().toString(36), task: "analyze", provider: "groq", model: "m", tokensIn: 100, tokensOut: 50, latencyMs: 1, cached: false, ok: true, createdAt: "", ...o });

describe("computeFrugality", () => {
  it("compares the funnel's tokens with sending every page read to a model", () => {
    const page = "x".repeat(4000); // ~1000 tokens
    const f = computeFrugality({
      runs: [run(10), run(10)],
      snapshots: [snap("a", "2026-10-05", "old"), snap("a", "2026-10-12", page), snap("b", "2026-10-12", page)],
      changes: [change("rule_rejected"), change("ai_rejected"), change("surfaced"), change("decided")],
      calls: [call({}), call({ cached: true, tokensIn: 0, tokensOut: 0 }), call({ provider: "rules", model: "rules", tokensIn: 0, tokensOut: 0 })],
    });
    expect(f.pagesRead).toBe(20);
    expect(f.unchanged).toBe(16);
    expect(f.droppedByRules).toBe(1);
    expect(f.droppedByAi).toBe(1);
    expect(f.reachedFounder).toBe(2);
    expect(f.aiCalls).toBe(2);
    expect(f.fromCache).toBe(1);
    expect(f.rulesOnlyCalls).toBe(1);
    expect(f.tokens).toBe(150);
    expect(f.naiveTokens).toBe(20 * (1000 + NAIVE_PROMPT_TOKENS + NAIVE_ANSWER_TOKENS)); // latest snapshot per page, not the old one
    expect(f.savedPct).toBe(99);
    expect(f.byModel).toEqual([{ model: "groq/m", calls: 2 }]);
  });
  it("ignores unfinished scans and invalid snapshots, and never reports a negative saving", () => {
    const f = computeFrugality({ runs: [run(5, "running"), run(1)], snapshots: [snap("a", "1", "y".repeat(40), false), snap("a", "0", "y".repeat(40))], changes: [], calls: [call({ tokensIn: 5000, tokensOut: 5000 })] });
    expect(f.scans).toBe(1);
    expect(f.pagesRead).toBe(1);
    expect(f.savedPct).toBe(0);
  });
  it("has nothing to compare before a scan has run", () => {
    const f = computeFrugality({ runs: [], snapshots: [], changes: [], calls: [] });
    expect(f).toMatchObject({ pagesRead: 0, naiveTokens: 0, savedPct: null, aiCalls: 0 });
  });
  it("formats token counts for a small card", () => {
    expect([compact(950), compact(1250), compact(16300), tokensOfLines(["abcd", "efgh"])]).toEqual(["950", "1.3K", "16K", 3]);
  });
});
