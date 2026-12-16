import { diffArrays } from "diff";
import type { Hunk } from "@/lib/types";
import { sha256Hex } from "@/lib/hash";

type Op = { t: "eq" | "del" | "add"; line: string };

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export function diffSnapshots(prev: string[], next: string[], context = 2): Hunk[] {
  const ops: Op[] = [];
  for (const part of diffArrays(prev, next)) {
    const t = part.added ? "add" : part.removed ? "del" : "eq";
    for (const line of part.value) ops.push({ t, line });
  }
  // Locate change blocks (runs of non-eq ops).
  const blocks: { start: number; end: number }[] = [];
  for (let i = 0; i < ops.length; i++) {
    if (ops[i].t === "eq") continue;
    let j = i;
    while (j < ops.length && ops[j].t !== "eq") j++;
    blocks.push({ start: i, end: j });
    i = j - 1;
  }
  // Merge blocks separated by <= 2 unchanged lines.
  const merged: { start: number; end: number }[] = [];
  for (const b of blocks) {
    const last = merged[merged.length - 1];
    if (last && b.start - last.end <= 2) last.end = b.end;
    else merged.push({ ...b });
  }
  const hunks: Hunk[] = [];
  for (const [mi, b] of merged.entries()) {
    const before: string[] = [];
    const after: string[] = [];
    for (let i = b.start; i < b.end; i++) {
      const o = ops[i];
      if (o.t !== "add") before.push(o.line);
      if (o.t !== "del") after.push(o.line);
    }
    const prevEnd = mi > 0 ? merged[mi - 1].end : 0;
    const nextStart = mi < merged.length - 1 ? merged[mi + 1].start : ops.length;
    const contextBefore = ops.slice(Math.max(prevEnd, b.start - context), b.start).map((o) => o.line);
    const contextAfter = ops.slice(b.end, Math.min(nextStart, b.end + context)).map((o) => o.line);
    if (squash(before.join(" ")) === squash(after.join(" "))) continue; // cosmetic only
    hunks.push({ before, after, contextBefore, contextAfter });
  }
  return hunks;
}

/** Deterministic change id: ch_ + 12 hex chars of sha256(sourceId|prevHash|nextHash). */
export async function changeId(sourceId: string, prevHash: string, nextHash: string): Promise<string> {
  return "ch_" + (await sha256Hex(`${sourceId}|${prevHash}|${nextHash}`)).slice(0, 12);
}

/** Lines that are genuinely new in a hunk (merged hunks also carry unchanged in-between lines on both sides). */
export function addedLines(h: Hunk): string[] {
  const before = new Set(h.before);
  return h.after.filter((l) => !before.has(l));
}
