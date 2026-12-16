import type { Belief } from "@/lib/types";

/** Resolve a belief against a fired hypothesis. Custom beliefs need a manual yes/no. */
export function resolveBelief(belief: Belief, firedHypothesisId: string): 0 | 1 | undefined {
  if (belief.hypothesisId === "custom") return undefined;
  return belief.hypothesisId === firedHypothesisId ? 1 : 0;
}

export function brier(beliefs: Belief[]): { score: number; n: number } | null {
  const r = beliefs.filter((b) => b.outcome === 0 || b.outcome === 1);
  if (r.length < 3) return null; // "Not enough resolved calls yet"
  return { score: Math.round((r.reduce((s, b) => s + (b.confidence - (b.outcome as number)) ** 2, 0) / r.length) * 1000) / 1000, n: r.length };
}

export const BUCKETS: [number, number][] = [[0.5, 0.6], [0.6, 0.7], [0.7, 0.8], [0.8, 0.951]];
export function calibrationBuckets(beliefs: Belief[]) {
  const r = beliefs.filter((b) => b.outcome === 0 || b.outcome === 1);
  return BUCKETS.map(([lo, hi]) => {
    const inB = r.filter((b) => b.confidence >= lo && b.confidence < hi);
    return { label: `${Math.round(lo * 100)}–${Math.min(95, Math.round(hi * 100))}%`, n: inB.length, hitRate: inB.length ? inB.filter((b) => b.outcome === 1).length / inB.length : null, expected: (lo + Math.min(hi, 0.95)) / 2 };
  });
}
