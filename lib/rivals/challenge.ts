import type { Analysis, Belief } from "@/lib/types";
import { BUCKETS, calibrationBuckets } from "./calibration";

/** At or above this confidence the card asks the founder to look at the case against their pick before it is saved. */
export const CHALLENGE_AT = 0.8;

export interface Challenge {
  /** The strongest competing explanations (at most two), each with what the founder would see if it were true. */
  alternatives: { label: string; explanation: string; watch: string[] }[];
  /** How the founder's own settled calls at this confidence turned out, if there are any. */
  history: { range: string; n: number; hitRate: number } | null;
  /** A calmer confidence to offer: 15 points lower, in steps of 5, never below 50%. */
  lowerTo: number;
}

/**
 * Rules-based "devil's advocate": no model is involved, so it works when every free AI quota is spent. Returns null when there is
 * nothing to challenge (confidence below the line, or no competing explanation on the card).
 * `pickedId` is the chosen hypothesis id, or "custom" for the founder's own take (then every hypothesis is a competitor).
 */
export function buildChallenge(a: Analysis | undefined, pickedId: string, confidence: number, past: Belief[]): Challenge | null {
  if (!a || confidence < CHALLENGE_AT) return null;
  const alternatives = a.hypotheses.filter((h) => h.id !== pickedId).slice(0, 2).map((h) => ({ label: h.label, explanation: h.explanation, watch: h.tripwires.map((t) => t.description) }));
  if (!alternatives.length) return null;
  const i = BUCKETS.findIndex(([lo, hi]) => confidence >= lo && confidence < hi);
  const b = i >= 0 ? calibrationBuckets(past)[i] : undefined;
  return {
    alternatives,
    history: b && b.n > 0 && b.hitRate != null ? { range: b.label, n: b.n, hitRate: b.hitRate } : null,
    lowerTo: Math.max(0.5, Math.round((confidence - 0.15) * 20) / 20),
  };
}
