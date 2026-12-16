import type { Opportunity } from "@/lib/types";
import presets from "@/data/presets.json";

const BASE = presets.baseHours as Record<string, number>;

export function estimateHours(o: Opportunity): number {
  const base = o.kind === "hackathon" ? BASE[o.mode === "online" ? "hackathon_online" : "hackathon_in_person"] : (BASE[o.kind] ?? BASE.other);
  const d = o.score?.distanceKm;
  const travel = o.mode !== "online" && d != null ? Math.min(12, (2 * d) / 50) : 0;
  return Math.round((base + travel) * 2) / 2;
}

export const monthKey = (iso?: string) => (iso ? iso.slice(0, 7) : undefined);
export const oppMonth = (o: Opportunity) => monthKey(o.startAt ?? o.deadlineAt);

export function hoursInMonth(goItems: Opportunity[], month: string): number {
  return goItems.filter((o) => oppMonth(o) === month).reduce((n, o) => n + (o.estHours ?? estimateHours(o)), 0);
}

/** Would adding `candidate` push its month over budget? */
export function budgetCheck(goItems: Opportunity[], candidate: Opportunity, budget: number) {
  const month = oppMonth(candidate) ?? new Date().toISOString().slice(0, 7);
  const current = hoursInMonth(goItems.filter((o) => o.id !== candidate.id), month);
  const total = current + (candidate.estHours ?? estimateHours(candidate));
  const over = Math.max(0, Math.round((total - budget) * 2) / 2);
  return { month, total, over, overBudget: over > 0, daysLost: Math.round(over / 8), droppable: goItems.filter((o) => oppMonth(o) === month && o.id !== candidate.id) };
}
