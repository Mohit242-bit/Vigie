// The landing page's "try the checkpoint" card must be the real recorded card, not a mock-up that drifted.
import { describe, expect, it } from "vitest";
import baked from "@/data/demo/llm-cache.json";
import { SAMPLE_ANALYSIS, SAMPLE_CARD_ID, SAMPLE_SPECS } from "@/lib/landing/sampleCard";
import { verifyQuote } from "@/lib/engine/verify";
import { demoLines } from "@/lib/demoRivals";
import { buildChallenge } from "@/lib/rivals/challenge";
import { shuffledOrder } from "@/lib/rivals/order";

type Recorded = { data: { summary: string; evidence: { quote: string; side: string }[]; hypotheses: { label: string; explanation: string; tripwires: { type: string; params: unknown; windowDays: number; description: string }[] }[] } };
const entries = Object.values((baked as unknown as { entries: Record<string, Recorded> }).entries);

describe("the landing page's sample card", () => {
  const rec = entries.find((e) => e.data?.summary === SAMPLE_ANALYSIS.summary);

  it("is the answer recorded from the model for the demo", () => {
    expect(rec, "no recorded answer with this summary in data/demo/llm-cache.json").toBeDefined();
    expect(rec!.data.hypotheses).toEqual(SAMPLE_SPECS);
    expect(rec!.data.evidence.map((e) => [e.quote, e.side])).toEqual(SAMPLE_ANALYSIS.evidence.map((e) => [e.quote, e.side]));
  });

  it("quotes the demo pages word for word (week 1 before, week 2 after)", () => {
    const before = demoLines("demo://brightloom-code/pricing", 1)!, after = demoLines("demo://brightloom-code/pricing", 2)!;
    const [b, a] = SAMPLE_ANALYSIS.evidence;
    expect(verifyQuote(b.quote, before)).toBe(true);
    expect(verifyQuote(a.quote, after)).toBe(true);
  });

  it("gets the same devil's advocate as in the app", () => {
    expect(buildChallenge(SAMPLE_ANALYSIS, "h2", 0.75, [])).toBeNull();
    const c = buildChallenge(SAMPLE_ANALYSIS, "h2", 0.85, [])!;
    expect(c.alternatives.map((x) => x.label)).toEqual(["Routine price adjustment", "Price test for elasticity"]);
    expect(c.lowerTo).toBeCloseTo(0.7);
    expect(shuffledOrder(3, SAMPLE_CARD_ID)).toEqual([1, 2, 0]); // not the model's order: the shuffle is visible
  });
});
