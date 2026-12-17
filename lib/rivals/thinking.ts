// "How you used the AI": does Vigie make the founder think more, or less? Computed only from the founder's own calls on this device.
// The design follows research on over-reliance: people lean on whatever the AI lists first (so cards shuffle the explanations),
// forcing a moment of reflection helps (the confidence check at 80%+), and feedback on outcomes is what improves judgement over
// time (tripwires settle calls; the Brier score shows calibration). See docs/HUMAN_JUDGMENT.md for the sources.
import type { Belief, Decision, Rejection } from "@/lib/types";
import { brier } from "./calibration";

export interface ThinkingReport {
  calls: number;
  /** Calls where the founder wrote their own explanation instead of picking one of the AI's. */
  ownTake: number;
  /** Calls on an AI explanation where we know its position in the model's own order. */
  rankedCalls: number;
  /** ...of which the founder picked the model's first explanation. */
  agreedWithFirst: number;
  /** Calls that met the confidence check (80%+), and how many of those the founder lowered. */
  challenged: number;
  lowered: number;
  settled: number;
  held: number;
  brier: number | null;
  /** Average confidence minus hit rate on settled calls, in points: positive = over-confident. Null below 3 settled calls. */
  overconfidencePts: number | null;
  /** Filtered items the founder put back from the Decision log. */
  putBack: number;
  /** Rival cards decided, how many had a gut call made before the AI's read was shown, and how many of those the evidence changed. */
  rivalDecisions: number;
  gut: number;
  gutChanged: number;
  /** Plain-language suggestions, most important first (at most two). */
  nudges: string[];
}

export function thinkingReport(beliefs: Belief[], rejections: Pick<Rejection, "overturned">[], decisions: Pick<Decision, "lens" | "choice" | "gut">[] = []): ThinkingReport {
  const rivalCalls = decisions.filter((d) => d.lens === "rivals" && (d.choice === "act" || d.choice === "watch" || d.choice === "ignore"));
  const withGut = rivalCalls.filter((d) => d.gut);
  const ranked = beliefs.filter((b) => b.hypothesisId !== "custom" && b.modelRank != null);
  const settledCalls = beliefs.filter((b) => b.outcome === 0 || b.outcome === 1);
  const held = settledCalls.filter((b) => b.outcome === 1).length;
  const br = brier(beliefs);
  const avgConfPct = settledCalls.length ? Math.round((settledCalls.reduce((s, b) => s + b.confidence, 0) / settledCalls.length) * 100) : 0;
  const hitPct = settledCalls.length ? Math.round((held / settledCalls.length) * 100) : 0;
  const overconfidencePts = settledCalls.length >= 3 ? avgConfPct - hitPct : null;
  const r: ThinkingReport = {
    calls: beliefs.length,
    ownTake: beliefs.filter((b) => b.hypothesisId === "custom").length,
    rankedCalls: ranked.length,
    agreedWithFirst: ranked.filter((b) => b.modelRank === 0).length,
    challenged: beliefs.filter((b) => b.challenge).length,
    lowered: beliefs.filter((b) => b.challenge === "lowered").length,
    settled: settledCalls.length,
    held,
    brier: br?.score ?? null,
    overconfidencePts,
    putBack: rejections.filter((x) => x.overturned).length,
    rivalDecisions: rivalCalls.length,
    gut: withGut.length,
    gutChanged: withGut.filter((d) => d.gut !== d.choice).length,
    nudges: [],
  };
  const n: string[] = [];
  if (r.overconfidencePts != null && r.overconfidencePts >= 10)
    n.push(`Your settled calls averaged ${avgConfPct}% confidence but held up ${hitPct}% of the time. Try a lower number next time.`);
  if (r.overconfidencePts != null && r.overconfidencePts <= -10)
    n.push("Your calls held up more often than your confidence said. You can trust your reading a little more.");
  if (r.rankedCalls >= 4 && r.agreedWithFirst / r.rankedCalls >= 0.8)
    n.push(`You picked the AI's own first explanation in ${r.agreedWithFirst} of ${r.rankedCalls} calls. Next card, decide what you think before you read the list.`);
  if (r.calls >= 5 && r.ownTake === 0)
    n.push("You have not written your own explanation yet. The AI's list is a starting point, not every possibility.");
  if (r.challenged >= 2 && r.lowered === 0)
    n.push("The confidence check has not changed a call yet. That is fine when the quotes are clear; check them before keeping a high number.");
  if (r.rivalDecisions >= 4 && r.gut === 0)
    n.push("Make the gut call before you read the AI's take: it is how you will see whether the AI is changing your mind.");
  if (r.calls >= 3 && r.putBack === 0)
    n.push("Open the Decision log once: the filter may have dropped something you care about, and putting it back teaches it.");
  r.nudges = n.slice(0, 2);
  return r;
}
