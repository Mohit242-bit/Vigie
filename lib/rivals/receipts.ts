// Judgment receipts: each decision stores the hash of the one before it, so the founder's record of what they decided, how sure
// they were and when cannot be quietly rewritten. Tamper-evident for casual edits, not tamper-proof: someone who recomputes the
// whole chain can forge it. Pure functions; nothing here touches the network.
import { sha256Hex } from "@/lib/hash";
import type { Decision } from "@/lib/types";

/** The fields a receipt covers, in a fixed order, with absent fields left out. */
export function canonical(d: Decision, prev: string): string {
  const o: Record<string, unknown> = { id: d.id, lens: d.lens, itemId: d.itemId, choice: d.choice, reason: d.reason, confidence: d.confidence, gut: d.gut, createdAt: d.createdAt, prev };
  return JSON.stringify(Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
}

export const chainHash = (d: Decision, prev: string) => sha256Hex(canonical(d, prev));

/** Attach `prev` and `hash` to a new decision, linking it after `lastHash` ("" for the first receipt). */
export async function sealDecision(d: Decision, lastHash: string): Promise<Decision> {
  return { ...d, prev: lastHash, hash: await chainHash(d, lastHash) };
}

export interface ChainReport { ok: boolean; checked: number; legacy: number; brokenAt?: number; reason?: string }

/** Walk the chain from its first receipt. Decisions made before receipts existed have no hash and are counted as legacy. */
export async function verifyChain(rows: Decision[]): Promise<ChainReport> {
  const hashed = rows.filter((r) => r.hash);
  const legacy = rows.length - hashed.length;
  if (!hashed.length) return { ok: true, checked: 0, legacy };
  const byPrev = new Map<string, Decision[]>();
  for (const r of hashed) byPrev.set(r.prev ?? "", [...(byPrev.get(r.prev ?? "") ?? []), r]);
  let cur: Decision | undefined = byPrev.get("")?.[0];
  if (!cur || (byPrev.get("")?.length ?? 0) > 1) return { ok: false, checked: 0, legacy, brokenAt: 0, reason: "no single first receipt" };
  let n = 0;
  while (cur) {
    if ((await chainHash(cur, cur.prev ?? "")) !== cur.hash) return { ok: false, checked: n, legacy, brokenAt: n, reason: "a receipt was edited" };
    n++;
    const next: Decision[] = byPrev.get(cur.hash ?? "") ?? [];
    if (next.length > 1) return { ok: false, checked: n, legacy, brokenAt: n, reason: "the chain forks" };
    cur = next[0];
  }
  if (n < hashed.length) return { ok: false, checked: n, legacy, brokenAt: n, reason: "a receipt was removed or moved" };
  return { ok: true, checked: n, legacy };
}
