import type { VigieDB } from "@/lib/db";
import { resolveBelief } from "./calibration";

/**
 * Settle every open call whose competing explanation has since been backed by a fired tripwire: if the founder picked an
 * explanation that was backed the call "held up" (1), otherwise "a different explanation fired" (0). Idempotent; custom takes need a
 * manual yes/no and are skipped. Returns how many calls were settled.
 */
export async function resolveBeliefs(db: VigieDB, now: Date = new Date()): Promise<number> {
  const fired = await db.tripwires.where("status").equals("fired").toArray();
  if (!fired.length) return 0;
  const [beliefs, hyps] = await Promise.all([db.beliefs.toArray(), db.hypotheses.toArray()]);
  const firedHyp = new Set(fired.map((t) => t.hypothesisId));
  let settled = 0;
  for (const b of beliefs) {
    if (b.outcome != null || b.hypothesisId === "custom") continue;
    // If several explanations of the same change were backed at once, the founder's own pick counts first: their call held up.
    const winner = hyps.find((h) => h.id === b.hypothesisId && firedHyp.has(h.id)) ?? hyps.find((h) => h.changeId === b.changeId && firedHyp.has(h.id));
    if (!winner) continue;
    const outcome = resolveBelief(b, winner.id);
    if (outcome == null) continue;
    await db.beliefs.update(b.id, { outcome, resolvedAt: now.toISOString() });
    settled++;
  }
  return settled;
}
