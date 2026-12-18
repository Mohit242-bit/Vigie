import type { VigieDB } from "@/lib/db";
import { newId } from "@/lib/ids";
import { saveDecision } from "@/lib/store";
import type { Belief } from "@/lib/types";
import { resolveBeliefs } from "./resolve";

/** How the call was made (see components/rivals/ChangeCard): where the pick sat in the model's order and on screen, and what the
 *  founder did when the confidence check challenged it. Feeds the "How you used the AI" report; never leaves the browser. */
export type CallMeta = Pick<Belief, "modelRank" | "shownRank" | "challenge" | "premortem"> & { gut?: "act" | "watch" | "ignore" };

/**
 * The founder's checkpoint on a rival change: record the decision, record the call (which explanation, how sure) and settle it right
 * away if a tripwire already backed one of the explanations. `hypothesisId` is a hypothesis id, "custom" (the founder's own take),
 * or "" when the founder ignores the change without taking a position (then no call is recorded).
 */
export async function decideChange(db: VigieDB, changeId: string, choice: "act" | "watch" | "ignore", hypothesisId: string | "custom", confidence: number, custom?: string, meta?: CallMeta): Promise<void> {
  await saveDecision({ lens: "rivals", itemId: changeId, choice, confidence: hypothesisId ? confidence : undefined, reason: custom || undefined, ...(meta?.gut ? { gut: meta.gut } : {}) });
  await db.changes.update(changeId, { status: "decided" });
  if (!hypothesisId) return;
  await db.beliefs.add({
    id: newId("bel"), changeId, hypothesisId, customText: hypothesisId === "custom" ? custom : undefined, confidence, createdAt: new Date().toISOString(),
    ...(meta?.modelRank != null ? { modelRank: meta.modelRank } : {}),
    ...(meta?.shownRank != null ? { shownRank: meta.shownRank } : {}),
    ...(meta?.challenge ? { challenge: meta.challenge } : {}),
    ...(meta?.premortem ? { premortem: meta.premortem } : {}),
  });
  await resolveBeliefs(db);
}
