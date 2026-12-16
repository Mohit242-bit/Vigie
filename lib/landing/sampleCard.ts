// The demo workspace's week-2 card for the fictional rival Brightloom Code, exactly as openai/gpt-oss-120b wrote it when the demo was
// recorded (data/demo/llm-cache.json). The landing page lets a visitor try the human checkpoint on it, with the app's own shuffle and
// devil's-advocate code. tests/sample-card.test.ts fails if this drifts from the recording or if a quote stops matching the page.
import type { Analysis, TripwireType } from "@/lib/types";

/** Also the shuffle key: it shows the explanations in the order 2nd, 3rd, 1st of the model's list, as in the film. */
export const SAMPLE_CARD_ID = "landing_brightloom_week2";
const RIVAL = "rv_demo_brightloom";
const ARMED_AT = "2026-10-19T09:00:00.000Z"; // demo week 2, read by the third scan

interface Spec { label: string; explanation: string; tripwires: { type: TripwireType; params: Record<string, string | number>; windowDays: number; description: string }[] }

export const SAMPLE_SPECS: Spec[] = [
  {
    label: "Routine price adjustment",
    explanation: "Brightloom updated pricing to reflect higher operating costs or market rates, a standard quarterly or annual revision.",
    tripwires: [
      { type: "price_change", params: { direction: "up", minPct: 15 }, windowDays: 30, description: "Pro or Teams monthly price rises further" },
      { type: "plan_change", params: { change: "added" }, windowDays: 30, description: "New annual billing option appears" },
    ],
  },
  {
    label: "Price test for elasticity",
    explanation: "The company may be experimenting with higher price points to gauge customer sensitivity before a broader rollout.",
    tripwires: [
      { type: "price_change", params: { direction: "up", minPct: 10 }, windowDays: 60, description: "Further price adjustments observed" },
      { type: "keyword", params: { pattern: "beta|agent" }, windowDays: 45, description: "Mentions of beta or agent features in marketing" },
    ],
  },
  {
    label: "Moving upmarket with added value",
    explanation: "Brightloom may be repositioning toward larger teams, adding premium features like annual discounts to justify higher prices.",
    tripwires: [
      { type: "plan_change", params: { change: "added" }, windowDays: 30, description: "New enterprise tier introduced" },
      { type: "job_signal", params: { function: "enterprise", minCount: 1 }, windowDays: 60, description: "Hiring enterprise sales staff" },
    ],
  },
];

export const SAMPLE_ANALYSIS: Analysis = {
  summary: "Brightloom Code raised Pro monthly price from $20 to $25 and Teams from $40 to $48, adding an annual billing discount note.",
  evidence: [
    { quote: "$20 /month ⏎ Everything in Hobby, plus unlimited completions and the PR review agent ⏎ Teams ⏎ $40 /month per user", side: "before", verified: true },
    { quote: "$25 /month ⏎ Everything in Hobby, plus unlimited completions and the PR review agent ⏎ Teams ⏎ $48 /month per user ⏎⏎ Annual billing saves 15%", side: "after", verified: true },
  ],
  hypotheses: SAMPLE_SPECS.map((s, i) => ({
    id: `h${i}`, changeId: SAMPLE_CARD_ID, rivalId: RIVAL, label: s.label, explanation: s.explanation, source: "ai" as const,
    tripwires: s.tripwires.map((t, j) => ({ ...t, id: `h${i}t${j}`, hypothesisId: `h${i}`, rivalId: RIVAL, createdAt: ARMED_AT, status: "armed" as const })),
  })),
  implications: [
    "Competitor price hike may set higher market price expectations.",
    "If price rise reflects added value, CodePilot must emphasize differentiating features.",
    "Shift toward upmarket could affect willingness of small teams to pay.",
  ],
  questionsForFounder: [
    "Do we anticipate similar pricing pressures, and how would we justify a price increase to our target segment?",
    "Should we monitor Brightloom's feature announcements to assess if they're adding premium capabilities?",
  ],
  model: "openai/gpt-oss-120b",
  verifiedQuoteCount: 2,
};

/** The tripwires of this card that the demo's fifth scan fires, when Brightloom adds a $60 Business plan: both are "a plan is added".
 * tests/sample-card-outcome.test.ts replays the demo with each pick and checks sampleOutcome against what the app records. */
export const FIRED_AT_SCAN_5 = ["New annual billing option appears", "New enterprise tier introduced"];

/** How the demo settles a call on this card (lib/rivals/resolve.ts): it held up if a tripwire of the pick fires, otherwise a
 * different explanation fired. */
export function sampleOutcome(hypothesisId: string): { heldUp: boolean; fired: string[] } {
  const h = SAMPLE_ANALYSIS.hypotheses.find((x) => x.id === hypothesisId);
  const fired = (h?.tripwires ?? []).map((t) => t.description).filter((d) => FIRED_AT_SCAN_5.includes(d));
  return { heldUp: fired.length > 0, fired };
}
