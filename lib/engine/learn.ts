// Few-shot memory + per-source threshold learning (roadmap §5.9). Pure functions over decisions.
import MiniSearch from "minisearch";
import type { Change, Decision, Rival } from "@/lib/types";
import { RULE_THRESHOLD_DEFAULT } from "./prescore";

export interface Example { choice: string; rival: string; sourceType: string; text: string }

const textOf = (c: Change) => c.hunks.flatMap((h) => [...h.before, ...h.after]).join(" ").slice(0, 300);

/** Index decided/overturned changes; return a function giving the 3 most similar past examples. */
export function buildMemory(changes: Change[], decisions: Decision[], rivals: Rival[]) {
  const name = (id: string) => rivals.find((r) => r.id === id)?.name ?? "rival";
  const docs: (Example & { id: string })[] = [];
  for (const c of changes) {
    const d = decisions.filter((x) => x.itemId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!d || !["ignore", "watch", "act", "overturn"].includes(d.choice)) continue;
    docs.push({ id: c.id, choice: d.choice === "overturn" ? "surface (overturned a filter)" : d.choice, rival: name(c.rivalId), sourceType: c.sourceType, text: textOf(c) });
  }
  if (!docs.length) return () => [] as Example[];
  const ms = new MiniSearch<Example & { id: string }>({ fields: ["text", "rival", "sourceType"], storeFields: ["choice", "rival", "sourceType", "text"] });
  ms.addAll(docs);
  return (c: Change): Example[] => {
    const q = `${textOf(c)} ${name(c.rivalId)} ${c.sourceType}`;
    return ms.search(q, { fuzzy: 0.2, prefix: true }).filter((r) => r.id !== c.id).slice(0, 3).map((r) => ({ choice: r.choice, rival: r.rival, sourceType: r.sourceType, text: r.text }));
  };
}

export interface ThresholdState { threshold: number; note?: string }
/**
 * Per-source rule threshold: lowered by 0.5 (min 1.0) when the founder overturned >= 2 rule rejections in 30 days;
 * raised by 0.5 (max 5) after >= 3 surfaced items in a row were marked Ignore.
 */
export function learnThreshold(sourceId: string, changes: Change[], decisions: Decision[], rivalName: string, now = new Date()): ThresholdState {
  let threshold = RULE_THRESHOLD_DEFAULT;
  const mine = new Map(changes.filter((c) => c.sourceId === sourceId).map((c) => [c.id, c]));
  const cutoff = now.getTime() - 30 * 86_400_000;
  const overturns = decisions.filter((d) => d.choice === "overturn" && mine.get(d.itemId)?.triage === undefined && mine.has(d.itemId) && Date.parse(d.createdAt) >= cutoff).length;
  let note: string | undefined;
  if (overturns >= 2) { threshold = Math.max(1.0, threshold - 0.5); note = `Vigie now watches ${rivalName} more closely because you overturned ${overturns} filtered changes.`; }
  const recent = decisions.filter((d) => mine.has(d.itemId) && ["ignore", "watch", "act"].includes(d.choice)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  let streak = 0;
  for (const d of recent) { if (d.choice === "ignore") streak++; else break; }
  if (streak >= 3) { threshold = Math.min(5, threshold + 0.5); note = `Vigie now filters ${rivalName} a bit harder because you ignored ${streak} surfaced changes in a row.`; }
  return { threshold, note };
}
