// The demo workspace plays an eight-week story with fictional rivals. This runs the real scan code (Dexie via fake-indexeddb) with the AI
// unavailable, so it also proves the rules-only path produces the intended cards, and that tripwires fire in weeks 4, 6 and 7 (0-based) and in
// no other week. (With the shipped model answers the same weeks pay off: tests/demo-baked-real.test.ts.)
import "fake-indexeddb/auto";
import { describe, it, expect, beforeAll, vi } from "vitest";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS, demoLines, demoWeekIso } from "@/lib/demoRivals";
import { extractPricePoints } from "@/lib/engine/prices";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile } from "@/lib/types";

const story: { week: number; read: number; changes: { source: string; status: string; reason?: string }[] }[] = [];
/** Fired tripwires after each simulated week: description, rival and the simulated time they fired. */
const firedAfter: { desc: string; rivalId: string; firedAt?: string }[][] = [];

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "all_providers_failed" })));
  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  for (let w = 0; w < DEMO_WEEKS; w++) {
    const before = new Set((await db.changes.toArray()).map((c) => c.id));
    const run = await runRivalsScan();
    const fresh = (await db.changes.toArray()).filter((c) => !before.has(c.id));
    firedAfter.push((await db.tripwires.where("status").equals("fired").toArray()).map((t) => ({ desc: t.description, rivalId: t.rivalId, firedAt: t.firedAt })));
    story.push({ week: w, read: run.counters.read, changes: fresh.map((c) => ({ source: DEMO_SOURCES.find((s) => s.id === c.sourceId)!.url.replace("demo://", ""), status: c.status, reason: c.rejectReason })) });
  }
});

describe("demo story (fictional rivals, simulated weeks)", () => {
  it("every demo page extracts the prices the story relies on", () => {
    const pts = (url: string, w: number) => extractPricePoints(demoLines(url, w)!).filter((p) => p.amount > 0).map((p) => `${p.plan}=${p.amount}`);
    expect(pts("demo://brightloom-code/pricing", 0)).toEqual(["Pro=20", "Teams=40"]);
    expect(pts("demo://brightloom-code/pricing", 2)).toEqual(["Pro=25", "Teams=48"]);
    expect(pts("demo://brightloom-code/pricing", 4)).toEqual(["Pro=25", "Teams=48", "Business=60"]);
    expect(pts("demo://quillstone-review/pricing", 0)).toEqual(["Pro=18", "Team=30"]);
    expect(pts("demo://quillstone-review/pricing", 3)).toEqual(["Pro=12", "Team=30"]);
    expect(pts("demo://quillstone-review/pricing", 7)).toEqual(["Pro=12", "Team=30", "Scale=45"]);
  });

  it("week 0 is a baseline: it reads four pages and reports nothing", () => {
    expect(story[0]).toMatchObject({ read: 4, changes: [] });
  });
  it("week 1: the launch note surfaces, the counter that only changes digits is filtered out", () => {
    const w = story[1].changes;
    expect(w.find((c) => c.source === "brightloom-code/changelog")?.status).toBe("surfaced");
    expect(["rule_rejected", "ai_rejected"]).toContain(w.find((c) => c.source === "brightloom-code/pricing")?.status);
  });
  it("week 2: the price rise surfaces", () => {
    expect(story[2].changes.find((c) => c.source === "brightloom-code/pricing")?.status).toBe("surfaced");
  });
  it("week 3: the other rival's price cut surfaces, the dark-mode note is filtered out", () => {
    const w = story[3].changes;
    expect(w.find((c) => c.source === "quillstone-review/pricing")?.status).toBe("surfaced");
    expect(["rule_rejected", "ai_rejected"]).toContain(w.find((c) => c.source === "brightloom-code/changelog")?.status);
  });
  it("week 4: the new enterprise plan surfaces and fires the tripwire armed by the week-2 price rise", () => {
    expect(story[4].changes.find((c) => c.source === "brightloom-code/pricing")?.status).toBe("surfaced");
    expect(firedAfter[3]).toEqual([]); // nothing fires early
    expect(firedAfter[4].map((t) => `${t.rivalId}:${t.desc}`)).toEqual(["rv_demo_brightloom:Enterprise features appear on site"]);
    expect(firedAfter[4].every((t) => Date.parse(t.firedAt!) === Date.parse(demoWeekIso(4)))).toBe(true); // simulated clock, not real time
  });
  it("week 5 is quiet", () => {
    expect(story[5].changes).toEqual([]);
    expect(firedAfter[5]).toEqual(firedAfter[4]);
  });
  it("week 6: the API launch surfaces and fires the API and the enterprise tripwires, on the simulated date", () => {
    expect(story[6].changes.find((c) => c.source === "brightloom-code/changelog")?.status).toBe("surfaced");
    const newlyFired = firedAfter[6].filter((t) => Date.parse(t.firedAt!) === Date.parse(demoWeekIso(6))); // simulated clock, not real time
    expect(newlyFired.map((t) => t.desc).sort()).toEqual(["API/integration language added", "Enterprise features appear on site"]);
    expect(firedAfter[6]).toHaveLength(firedAfter[5].length + 2);
    expect(firedAfter[6].some((t) => t.desc === "Your ICP terms appear in their copy")).toBe(false);
  });
  it("week 7: the new Quillstone plan and the longer trial surface and fire both of that rival's tripwires", () => {
    expect(story[7].changes.find((c) => c.source === "quillstone-review/pricing")?.status).toBe("surfaced");
    const qs = firedAfter[7].filter((t) => t.rivalId === "rv_demo_quillstone");
    expect(qs.map((t) => t.desc).sort()).toEqual(["A new plan is added", "Free/trial messaging expands"]);
    expect(qs.every((t) => Date.parse(t.firedAt!) === Date.parse(demoWeekIso(7)))).toBe(true);
  });
  it("tripwires fire in exactly three weeks (4, 6 and 7) and never in the quiet ones", () => {
    const weeks = firedAfter.map((f, w) => (f.length > (firedAfter[w - 1]?.length ?? 0) ? w : -1)).filter((w) => w >= 0);
    expect(weeks).toEqual([4, 6, 7]);
    expect(firedAfter[DEMO_WEEKS - 1]).toHaveLength(5);
  });
  it("scanning past the end changes nothing", async () => {
    const db = getDB();
    const n = await db.changes.count();
    await runRivalsScan();
    expect(await db.changes.count()).toBe(n);
  });
  it("tripwires are armed at the simulated time of the change that spawned them", async () => {
    const tws = await getDB().tripwires.toArray();
    expect(tws.length).toBeGreaterThan(0);
    for (const t of tws) expect(new Date(t.createdAt).getUTCFullYear()).toBe(2026);
    expect(tws.every((t) => Date.parse(t.createdAt) <= Date.parse(demoWeekIso(DEMO_WEEKS)))).toBe(true);
  });
});
