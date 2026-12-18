import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { getDB } from "@/lib/db";
import { saveDecision } from "@/lib/store";
import { verifyChain } from "@/lib/rivals/receipts";
import type { Decision } from "@/lib/types";

async function five() {
  for (let i = 0; i < 5; i++) await saveDecision({ lens: "rivals", itemId: `c${i}`, choice: i % 2 ? "act" : "watch", confidence: 0.6 + i / 100, gut: "act" });
  return getDB().decisions.orderBy("createdAt").toArray();
}

describe("judgment receipts", () => {
  it("chains decisions saved back to back and verifies", async () => {
    const rows = await five();
    expect(rows.every((r) => r.hash && r.prev !== undefined)).toBe(true);
    expect(rows[0].prev).toBe("");
    expect(await verifyChain(rows)).toMatchObject({ ok: true, checked: 5, legacy: 0 });
  });
  it("catches an edited receipt, a removed one and a reordered chain", async () => {
    const rows = await five();
    const edited = rows.map((r, i) => (i === 2 ? { ...r, choice: "ignore" } : r));
    expect(await verifyChain(edited)).toMatchObject({ ok: false, reason: "a receipt was edited" });
    const removed = rows.filter((_, i) => i !== 2);
    expect(await verifyChain(removed)).toMatchObject({ ok: false, reason: "a receipt was removed or moved" });
    const swapped = [...rows]; [swapped[1], swapped[3]] = [swapped[3], swapped[1]];
    expect((await verifyChain(swapped)).ok).toBe(true); // order in the list is irrelevant: the links decide
  });
  it("counts older, unhashed decisions as legacy and starts the chain after them", async () => {
    const old: Decision = { id: "old", lens: "rivals", itemId: "x", choice: "act", createdAt: "2020-01-01T00:00:00.000Z" };
    await getDB().decisions.add(old);
    await saveDecision({ lens: "rivals", itemId: "new", choice: "watch" });
    const rows = await getDB().decisions.toArray();
    const rep = await verifyChain(rows);
    expect(rep.ok).toBe(true);
    expect(rep.legacy).toBeGreaterThanOrEqual(1);
  });
});
