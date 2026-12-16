import { describe, it, expect } from "vitest";
import type { Change, Decision, Rival } from "@/lib/types";
import { buildMemory, learnThreshold } from "@/lib/engine/learn";

const rivals: Rival[] = [{ id: "r1", name: "Cursor", domain: "cursor.com" }];
const ch = (id: string, text: string, extra: Partial<Change> = {}): Change => ({ id, rivalId: "r1", sourceId: "s1", sourceType: "pricing", fromAt: "a", toAt: "b", hunks: [{ before: [], after: [text], contextBefore: [], contextAfter: [] }], signals: { priceChanges: [], planChanges: [], keywordHits: [] }, prescore: 5, status: "surfaced", ...extra });
const dec = (itemId: string, choice: string, at: string): Decision => ({ id: itemId + choice + at, lens: "rivals", itemId, choice, createdAt: at });

describe("few-shot memory", () => {
  it("returns similar past decisions and never the change itself", () => {
    const past = [ch("a", "Pro plan now includes unlimited agent requests"), ch("b", "Footer copyright year updated and cookie banner text")];
    const decisions = [dec("a", "act", "2026-01-01"), dec("b", "ignore", "2026-01-02")];
    const mem = buildMemory(past, decisions, rivals);
    const ex = mem(ch("new", "Pro plan unlimited agent requests are now metered"));
    expect(ex[0]).toMatchObject({ choice: "act", rival: "Cursor" });
    expect(mem(past[0]).some((e) => e.text.includes("unlimited agent"))).toBe(false);
    expect(buildMemory([], [], rivals)(past[0])).toEqual([]);
  });
});

describe("threshold learning", () => {
  const now = new Date("2026-12-16T00:00:00Z");
  const rejected = (id: string) => ch(id, "tiny", { status: "overturned" });
  it("2 overturns in 30 days lowers the threshold by 0.5", () => {
    const r = learnThreshold("s1", [rejected("x"), rejected("y")], [dec("x", "overturn", "2026-12-10T00:00:00Z"), dec("y", "overturn", "2026-12-12T00:00:00Z")], "Cursor", now);
    expect(r.threshold).toBe(2.0);
    expect(r.note).toMatch(/overturned 2/);
  });
  it("old overturns do not count", () => {
    expect(learnThreshold("s1", [rejected("x"), rejected("y")], [dec("x", "overturn", "2026-10-01T00:00:00Z"), dec("y", "overturn", "2026-10-02T00:00:00Z")], "Cursor", now).threshold).toBe(2.5);
  });
  it("3 ignores in a row raises it by 0.5 (max 5)", () => {
    const cs = ["a", "b", "c"].map((i) => ch(i, "x"));
    const ds = [dec("a", "ignore", "2026-12-01"), dec("b", "ignore", "2026-12-02"), dec("c", "ignore", "2026-12-03")];
    expect(learnThreshold("s1", cs, ds, "Cursor", now).threshold).toBe(3.0);
    expect(learnThreshold("s1", cs, [...ds, dec("a", "act", "2026-12-04")], "Cursor", now).threshold).toBe(2.5);
  });
});
