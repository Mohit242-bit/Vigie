import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { VigieDB } from "@/lib/db";
import { activeDelta, addActiveMs, fmtDuration, IDLE_MS, MAX_TICK_MS, readActiveTime, weekKeyOf } from "@/lib/activeTime";

describe("active time", () => {
  const base = { now: 100_000, lastTick: 95_000, lastInput: 99_000, visible: true };
  it("counts a tick while the tab is visible and the founder is active", () => expect(activeDelta(base)).toBe(5000));
  it("stops when the tab is hidden or the founder went idle", () => {
    expect(activeDelta({ ...base, visible: false })).toBe(0);
    expect(activeDelta({ ...base, lastInput: base.now - IDLE_MS - 1 })).toBe(0);
  });
  it("ignores gaps from sleep or throttled background tabs", () => {
    expect(activeDelta({ ...base, lastTick: base.now - MAX_TICK_MS - 1 })).toBe(0);
    expect(activeDelta({ ...base, lastTick: base.now + 10 })).toBe(0);
  });
  it("adds up per ISO week and in total", async () => {
    const db = new VigieDB("active-time-test");
    const mon = new Date("2026-12-14T10:00:00Z"), next = new Date("2026-12-21T10:00:00Z");
    await addActiveMs(db, 60_000, mon); await addActiveMs(db, 30_000, mon); await addActiveMs(db, 0, mon); await addActiveMs(db, 45_000, next);
    expect(weekKeyOf(mon)).toBe("activeMs:2026-W51");
    expect(await readActiveTime(db, mon)).toEqual({ thisWeekMs: 90_000, totalMs: 135_000, weeks: 2 });
  });
  it("formats durations for people", () => {
    expect(fmtDuration(42_000)).toBe("42 s");
    expect(fmtDuration(245_000)).toBe("4 min 05 s");
    expect(fmtDuration(4_320_000)).toBe("1 h 12 min");
  });
});
