import type { Belief, Change, Tripwire } from "@/lib/types";

/**
 * You against the AI, settled by what the rivals did next. Cards show the explanations in a shuffled order, so the founder never
 * sees which one the model listed first. This counts how the founder's own picks did, and how they would have done by always taking
 * the model's first explanation instead: the cost or benefit of leaning on the AI, measured on outcomes rather than opinions.
 * Only calls a fired tripwire has settled count, and only on cards the model wrote (a founder's own take, or a card built from the
 * rules library, has no "AI's first explanation" to compare). A fired tripwire backs an explanation; it does not prove it.
 */
export interface Scoreboard {
  /** Settled calls that can be compared. */
  settled: number;
  /** ...of which the founder's pick was backed. */
  you: number;
  /** ...of which the model's first explanation was backed. */
  ai: number;
  /** ...where the founder picked the model's first explanation anyway. */
  same: number;
}

export function scoreboard(beliefs: Belief[], changes: Pick<Change, "id" | "analysis">[], fired: Pick<Tripwire, "hypothesisId">[]): Scoreboard {
  const backed = new Set(fired.map((t) => t.hypothesisId));
  const byId = new Map(changes.map((c) => [c.id, c]));
  const s: Scoreboard = { settled: 0, you: 0, ai: 0, same: 0 };
  for (const b of beliefs) {
    if ((b.outcome !== 0 && b.outcome !== 1) || b.hypothesisId === "custom") continue;
    const first = byId.get(b.changeId)?.analysis?.hypotheses[0];
    if (!first || first.source !== "ai") continue;
    s.settled++;
    s.you += b.outcome;
    if (backed.has(first.id)) s.ai++;
    if (first.id === b.hypothesisId) s.same++;
  }
  return s;
}

/** One plain sentence on the tally, or null before anything is settled. */
export function scoreboardLine(s: Scoreboard): string | null {
  if (!s.settled) return null;
  if (s.you > s.ai) return "So far your own judgement did better than leaning on the AI would have.";
  if (s.you < s.ai) return "So far the AI's first explanation did better than your picks. Worth a look at why.";
  return "Level so far: leaning on the AI would have done exactly as well as you.";
}
