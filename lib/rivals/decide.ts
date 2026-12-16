import type { VigieDB } from "@/lib/db";
import { newId } from "@/lib/ids";
import { saveDecision } from "@/lib/store";
import { resolveBeliefs } from "./resolve";

/**
 * The founder's checkpoint on a rival change: record the decision, record the call (which explanation, how sure) and settle it right
 * away if a tripwire already backed one of the explanations. `hypothesisId` is a hypothesis id or "custom" (the founder's own take).
 */
export async function decideChange(db: VigieDB, changeId: string, choice: "act" | "watch" | "ignore", hypothesisId: string | "custom", confidence: number, custom?: string): Promise<void> {
  await saveDecision({ lens: "rivals", itemId: changeId, choice, confidence, reason: custom || undefined });
  await db.changes.update(changeId, { status: "decided" });
  await db.beliefs.add({ id: newId("bel"), changeId, hypothesisId, customText: hypothesisId === "custom" ? custom : undefined, confidence, createdAt: new Date().toISOString() });
  await resolveBeliefs(db);
}
