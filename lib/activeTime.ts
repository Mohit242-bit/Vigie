// Measured time in Vigie, for the Time-Saved card: how long the founder actually spends on their weekly pass, so the saving is
// measured rather than claimed. Only *active* time counts: the tab must be visible and there must have been a click, key press,
// scroll or touch in the last IDLE_MS. It is stored per ISO week in the current workspace's own database and never leaves the
// browser (no analytics, no server).
import { isoWeekKey } from "@/lib/time";
import type { VigieDB } from "@/lib/db";

/** No input for this long and the time stops counting (reading a card is fine; leaving the tab open over lunch is not). */
export const IDLE_MS = 90_000;
/** A gap longer than this between two ticks (sleep, throttled background tab) is not counted. */
export const MAX_TICK_MS = 15_000;

export const weekKeyOf = (d: Date) => `activeMs:${isoWeekKey(d.toISOString())}`;

/** Milliseconds to add for one tick of the clock. Pure, so the rules are unit-tested. */
export function activeDelta(o: { now: number; lastTick: number; lastInput: number; visible: boolean }): number {
  if (!o.visible || o.now - o.lastInput > IDLE_MS) return 0;
  const d = o.now - o.lastTick;
  return d > 0 && d <= MAX_TICK_MS ? d : 0;
}

export async function addActiveMs(db: VigieDB, ms: number, at = new Date()): Promise<void> {
  if (ms <= 0) return;
  const key = weekKeyOf(at);
  await db.transaction("rw", db.settings, async () => {
    const cur = (await db.settings.get(key))?.value;
    await db.settings.put({ key, value: (typeof cur === "number" ? cur : 0) + Math.round(ms) });
  });
}

export interface ActiveTime { thisWeekMs: number; totalMs: number; weeks: number }
export async function readActiveTime(db: VigieDB, now = new Date()): Promise<ActiveTime> {
  const rows = await db.settings.filter((r) => r.key.startsWith("activeMs:")).toArray();
  const num = (v: unknown) => (typeof v === "number" ? v : 0);
  return {
    thisWeekMs: num(rows.find((r) => r.key === weekKeyOf(now))?.value),
    totalMs: rows.reduce((s, r) => s + num(r.value), 0),
    weeks: rows.filter((r) => num(r.value) > 0).length,
  };
}

/** "4 min 05 s", "1 h 12 min" */
export function fmtDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, "0")} s`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
