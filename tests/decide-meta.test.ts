// The decision checkpoint stores how a call was made (for the "How you used the AI" report), and ignoring a change without taking
// a position records the decision but no call, so it cannot distort calibration.
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { decideChange } from "@/lib/rivals/decide";
import { DEMO_RIVALS, DEMO_SOURCES } from "@/lib/demoRivals";
import demo from "@/data/demo/workspace.json";
import type { Change, FounderProfile } from "@/lib/types";

let open: Change[] = [];

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "all_providers_failed" })));
  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  for (let w = 0; w < 4 && open.length < 2; w++) {
    await runRivalsScan();
    open = await db.changes.where("status").anyOf("surfaced", "overturned").toArray();
  }
});

describe("decision metadata", () => {
  it("keeps where the pick sat and what the confidence check did", async () => {
    const db = getDB();
    const c = open[0];
    expect(c?.analysis?.hypotheses.length).toBeGreaterThan(1);
    await decideChange(db, c.id, "act", c.analysis!.hypotheses[1].id, 0.7, undefined, { modelRank: 1, shownRank: 0, challenge: "lowered", premortem: "We misread a promo as a price rise" });
    const b = await db.beliefs.where("changeId").equals(c.id).first();
    expect(b).toMatchObject({ modelRank: 1, shownRank: 0, challenge: "lowered", confidence: 0.7, premortem: "We misread a promo as a price rise" });
  });
  it("records an ignore without a pick as a decision with no call", async () => {
    const db = getDB();
    const c = open[1] ?? open[0];
    const before = await db.beliefs.count();
    await decideChange(db, c.id, "ignore", "", 0.6);
    expect(await db.beliefs.count()).toBe(before);
    const d = await db.decisions.where("itemId").equals(c.id).last();
    expect(d).toMatchObject({ choice: "ignore" });
    expect(d?.confidence).toBeUndefined();
    expect((await db.changes.get(c.id))?.status).toBe("decided");
  });
});
