import type { Account, Rubric } from "@/lib/types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const kwRe = (k: string) => new RegExp(`(^|[^a-z0-9])${esc(k.toLowerCase()).replace(/\s+/g, "\\s+")}($|[^a-z0-9])`, "i");

/** The sentence containing the match, verbatim, trimmed to 160 chars. */
function snippetAround(text: string, index: number, len: number): string {
  const dot = text.lastIndexOf(". ", index);
  const start = Math.max(dot >= 0 ? dot + 2 : 0, text.lastIndexOf("\n", index) + 1);
  const endDot = text.indexOf(". ", index + len);
  const endNl = text.indexOf("\n", index + len);
  const ends = [endDot >= 0 ? endDot + 1 : text.length, endNl >= 0 ? endNl : text.length];
  const end = Math.min(...ends);
  const s = text.slice(start, end).trim();
  return s.length > 160 ? s.slice(Math.max(0, index - start - 60), Math.max(0, index - start - 60) + 160).trim() : s;
}

export function scoreAccount(a: Account, rubric: Rubric): Account {
  const matches: Account["matches"] = [];
  let disqualifiedBy: string | undefined;
  let got = 0;
  const total = rubric.attributes.filter((x) => x.kind === "positive").reduce((n, x) => n + x.weight, 0) || 1;
  for (const attr of rubric.attributes) {
    for (const kw of attr.keywords) {
      const m = kwRe(kw).exec(a.text);
      if (!m) continue;
      const idx = m.index + (m[1]?.length ?? 0);
      if (attr.kind === "disqualifier") { disqualifiedBy = attr.label; break; }
      matches.push({ attributeKey: attr.key, snippet: snippetAround(a.text, idx, kw.length) });
      got += attr.weight;
      break; // one match per attribute
    }
    if (disqualifiedBy) break;
  }
  if (disqualifiedBy) return { ...a, matches: [], score: 0, disqualifiedBy };
  return { ...a, matches, score: Math.round((got / total) * 1000) / 1000, disqualifiedBy: undefined };
}

export const scoreAll = (accounts: Account[], rubric: Rubric) => accounts.map((a) => scoreAccount(a, rubric));
export const NEEDS_YOU_MIN = 0.4;
/**
 * A company fits when its post matches two of the checklist's signals, or 40% of its weight. One post rarely shows more than
 * two or three signals, so with a long checklist the 40% alone would leave almost nobody (measured on 209 posts, Dec 2026).
 */
export const fits = (a: Account) => !a.disqualifiedBy && (a.score >= NEEDS_YOU_MIN || a.matches.length >= 2);
/**
 * When nothing fits, the closest companies that matched exactly one signal, labelled as weak matches by the page.
 * Never promoted to a fit: they exist so an empty list is not mistaken for a broken lens.
 */
export function weakAccounts(scored: Account[], decided: Set<string>, max = 3): Account[] {
  return scored.filter((a) => !fits(a) && !a.disqualifiedBy && a.matches.length === 1 && !decided.has(a.id)).sort((x, y) => y.score - x.score || x.id.localeCompare(y.id)).slice(0, max);
}
export function pickAccounts(scored: Account[], decided: Set<string>, max = 5): Account[] {
  return scored.filter((a) => fits(a) && !decided.has(a.id)).sort((x, y) => y.score - x.score || x.id.localeCompare(y.id)).slice(0, max);
}
