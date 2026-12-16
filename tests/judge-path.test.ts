// The checklist on the Brief reads these counts. A query on a field that is not an index throws in the browser (it did, once), so run
// them against a real (fake-indexeddb) database through the real scan, with no AI.
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { decideChange } from "@/lib/rivals/decide";
import { judgePathProgress, NO_PROGRESS } from "@/lib/judgePath";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import demo from "@/data/demo/workspace.json";
import type { FounderProfile } from "@/lib/types";

const progress: Awaited<ReturnType<typeof judgePathProgress>>[] = [];

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "all_providers_failed" })));
  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  expect(await judgePathProgress(db)).toEqual(NO_PROGRESS);
  for (let w = 0; w < DEMO_WEEKS; w++) {
    await runRivalsScan();
    for (const c of await db.changes.where("status").anyOf("surfaced", "overturned").toArray()) await decideChange(db, c.id, "watch", c.analysis!.hypotheses[0].id, 0.7);
    progress.push(await judgePathProgress(db));
  }
});

describe("judge path progress", () => {
  it("counts finished scans one by one", () => expect(progress.map((p) => p.scans)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]));
  it("sees the first decision after the first card", () => expect(progress[1].decided).toBeGreaterThanOrEqual(1));
  it("sees a tripwire fire in scan 5 and not before", () => {
    expect(progress[3].fired).toBe(0);
    expect(progress[4].fired).toBeGreaterThanOrEqual(1);
  });
  it("sees three settled calls by scan 7", () => expect(progress[6].settled).toBeGreaterThanOrEqual(3));
  it("sees a filtered item that was put back", async () => {
    const db = getDB();
    expect(progress[7].putBack).toBe(0);
    await db.rejections.add({ id: "rej_x", lens: "rivals", itemId: "c1", by: "rule", reason: "noise", createdAt: new Date().toISOString(), overturned: true });
    expect((await judgePathProgress(db)).putBack).toBe(1);
  });
});
