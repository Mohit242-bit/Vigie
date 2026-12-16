import type { Hunk } from "@/lib/types";

/** Parse a unified diff (changedetection.io /api/v1/changes `diff`) into hunks. */
export function parseUnifiedDiff(text: string): Hunk[] {
  const hunks: Hunk[] = [];
  let cur: Hunk | null = null;
  let seenChange = false;
  const flush = () => {
    if (cur && (cur.before.length || cur.after.length)) hunks.push(cur);
    cur = null;
    seenChange = false;
  };
  for (const line of text.split("\n")) {
    if (line.startsWith("@@")) {
      flush();
      cur = { before: [], after: [], contextBefore: [], contextAfter: [] };
      continue;
    }
    if (line.startsWith("###")) { flush(); continue; }
    if (!cur) continue; // header lines (---, +++, uuid...) before the first @@
    if (line.startsWith("\\")) continue; // "\ No newline at end of file"
    const body = line.slice(1);
    if (line.startsWith("-") || line.startsWith("+")) {
      if (seenChange && cur.contextAfter.length) {
        // context between two changes: fold it into both sides
        cur.before.push(...cur.contextAfter);
        cur.after.push(...cur.contextAfter);
        cur.contextAfter = [];
      }
      seenChange = true;
      (line.startsWith("-") ? cur.before : cur.after).push(body);
    } else if (line.startsWith(" ")) {
      (seenChange ? cur.contextAfter : cur.contextBefore).push(body);
    }
  }
  flush();
  return hunks;
}

/** Render hunks for display: context with two spaces, removed with "- ", added with "+ ". */
export function unifiedDiff(hunks: Hunk[]): string {
  return hunks.map((h) => [
    ...h.contextBefore.map((l) => `  ${l}`), ...h.before.map((l) => `- ${l}`), ...h.after.map((l) => `+ ${l}`), ...h.contextAfter.map((l) => `  ${l}`),
  ].join("\n")).join("\n  …\n");
}
