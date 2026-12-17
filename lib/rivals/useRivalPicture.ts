"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { buildBattlecard, type Battlecard } from "./battlecard";
import type { Belief, Snapshot } from "@/lib/types";

export interface Move { date: string; rival: string; text: string }

/** Every rival's card, and every move of the last `days` days across rivals, newest first. Filtered-out changes are not moves. */
export function useRivalPicture(days = 30): { cards: Battlecard[]; moves: Move[] } | undefined {
  return useLiveQuery(async () => {
    const db = getDB();
    const [rivals, sources, changes, decisions, beliefs, tripwires] = await Promise.all([
      db.rivals.toArray(), db.sources.toArray(), db.changes.toArray(),
      db.decisions.where("lens").equals("rivals").toArray(), db.beliefs.toArray(), db.tripwires.toArray(),
    ]);
    const ids = sources.filter((s) => s.type === "pricing" || (s.type === "jobs" && s.ats)).map((s) => s.id);
    const latest = new Map<string, Snapshot>();
    for (const s of ids.length ? await db.snapshots.where("sourceId").anyOf(ids).toArray() : []) {
      const cur = latest.get(s.sourceId);
      if (s.valid && (!cur || cur.fetchedAt < s.fetchedAt)) latest.set(s.sourceId, s);
    }
    const cards = rivals.map((rival) => buildBattlecard({ rival, sources, latest, changes, decisions, beliefs: beliefs as Belief[], tripwires }));
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const moves: Move[] = [];
    for (const c of changes) {
      if (c.status === "rule_rejected" || c.status === "ai_rejected") continue;
      const rival = rivals.find((r) => r.id === c.rivalId)?.name ?? "Rival";
      if (c.basis === "dated_entries" && c.entries?.length) { for (const e of c.entries) if (e.date >= since) moves.push({ date: e.date, rival, text: e.title || "an update" }); }
      else if (c.toAt.slice(0, 10) >= since) moves.push({ date: c.toAt.slice(0, 10), rival, text: c.analysis?.summary ?? `${c.sourceType} page changed` });
    }
    moves.sort((a, b) => b.date.localeCompare(a.date));
    return { cards, moves };
  }, [days]);
}
