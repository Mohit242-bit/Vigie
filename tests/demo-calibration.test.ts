// The whole human-judgment loop on the demo story, through the real scan and decision code (no AI available: rules only):
// the founder decides on every card as it appears; tripwires fire in scans 5, 7 and 8; each firing settles the call the founder made
// when the tripwire was armed; after the third settled call the calibration meter has a score.
import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { decideChange } from "@/lib/rivals/decide";
import { brier, calibrationBuckets } from "@/lib/rivals/calibration";
import { DEMO_RIVALS, DEMO_SOURCES, DEMO_WEEKS } from "@/lib/demoRivals";
import demo from "@/data/demo/workspace.json";
import type { Belief, FounderProfile } from "@/lib/types";

const settledAfter: Belief[][] = [];
const hypLabel = new Map<string, string>();

beforeAll(async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "all_providers_failed" })));
  const db = getDB();
  await db.profile.put(demo.profile as FounderProfile);
  await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES);
  for (let w = 0; w < DEMO_WEEKS; w++) {
    await runRivalsScan();
    for (const c of await db.changes.where("status").anyOf("surfaced", "overturned").toArray()) {
      // the founder always picks the first explanation on the card, 70% sure
      await decideChange(db, c.id, "watch", c.analysis!.hypotheses[0].id, 0.7);
    }
    settledAfter.push((await db.beliefs.toArray()).filter((b) => b.outcome != null));
  }
  for (const h of await db.hypotheses.toArray()) hypLabel.set(h.id, h.label);
});

describe("calls are settled by the tripwires, one payoff at a time", () => {
  it("nothing is settled before the first tripwire fires", () => {
    for (const w of [0, 1, 2, 3]) expect(settledAfter[w]).toHaveLength(0);
  });
  it("week 5: 'Moving upmarket' is backed, so the call that picked it held up", () => {
    expect(settledAfter[4]).toHaveLength(1);
    expect(hypLabel.get(settledAfter[4][0].hypothesisId)).toBe("Moving upmarket");
    expect(settledAfter[4][0].outcome).toBe(1);
  });
  it("week 7: 'Platform expansion' is backed, so the call that picked 'Moving into your segment' did not hold up, and the meter appears", () => {
    expect(settledAfter[6]).toHaveLength(3);
    const b = settledAfter[6].find((x) => hypLabel.get(x.hypothesisId) === "Moving into your segment")!;
    expect(b.outcome).toBe(0);
    expect(brier(settledAfter[6])?.n).toBe(3);
  });
  it("week 8: the trial and the new plan are both backed, so 'Growth push' held up", async () => {
    expect(settledAfter[7]).toHaveLength(4);
    const b = settledAfter[7].find((x) => hypLabel.get(x.hypothesisId) === "Growth push")!;
    expect(b.outcome).toBe(1);
    const score = brier(settledAfter[7]);
    expect(score).not.toBeNull();
    expect(score!.n).toBe(4);
    expect(score!.score).toBeCloseTo((0.49 + 0.09 * 3) / 4, 3); // one miss and three hits at 70%
    expect(calibrationBuckets(settledAfter[7]).find((x) => x.label === "70–80%")).toMatchObject({ n: 4 });
  });
});
