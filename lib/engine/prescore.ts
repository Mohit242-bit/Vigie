import type { Change, Hunk, JobDelta, PriceChange, SourceType } from "@/lib/types";
import importance from "@/data/lexicons/importance.json";
import { addedLines } from "./diff";

const KEYWORD_RES = importance.keywords.map((k) => ({ k, re: new RegExp("\\b(?:" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")\\b", "i") }));
export const RULE_THRESHOLD_DEFAULT = 2.5;

export function keywordHits(hunks: Hunk[]): string[] {
  const added = hunks.flatMap(addedLines).join("\n");
  return KEYWORD_RES.filter(({ re }) => re.test(added)).map(({ k }) => k);
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const ratio = (a: string, b: string) => 1 - levenshtein(a, b) / Math.max(a.length, b.length, 1);

const BASE: Record<SourceType, number> = { pricing: 3, changelog: 2, jobs: 2, homepage: 2, blog: 1, custom: 1 };

export interface PrescoreInput {
  sourceType: SourceType; hunks: Hunk[]; priceChanges: PriceChange[]; planChanges: string[];
  keywordHits: string[]; jobDelta?: JobDelta;
}

export function prescore(inp: PrescoreInput): { score: number; reason: string } {
  let s = BASE[inp.sourceType];
  const real = inp.priceChanges.filter((p) => p.kind !== "currency_variant");
  if (real.some((p) => p.kind === "changed" || p.kind === "added" || p.kind === "removed")) s += 4;
  if (inp.planChanges.length) s += 3;
  s += Math.min(3, inp.keywordHits.length);
  const chars = inp.hunks.reduce((n, h) => n + h.before.join("").length + h.after.join("").length, 0);
  s += Math.min(2, Math.log10(1 + chars));
  let jobBoost = false;
  if (inp.jobDelta) {
    const d = inp.jobDelta;
    if (Object.values(d.byFunction).some((c) => c >= 3) || d.newCountries.length > 0) { s += 2; jobBoost = true; }
    if (d.added.some((j) => j.function === "leadership")) s += 1;
  }
  const onlyCurrency = inp.priceChanges.length > 0 && inp.priceChanges.every((p) => p.kind === "currency_variant");
  if (onlyCurrency) s -= 3;
  const typoLevel = inp.hunks.length > 0 && inp.hunks.every((h) => h.before.length === 1 && h.after.length === 1 && ratio(h.before[0], h.after[0]) > 0.9);
  if (typoLevel) s -= 2;
  s = Math.round(s * 10) / 10;

  let reason = "low importance score";
  if (onlyCurrency) reason = "currency/locale variant";
  else if (inp.hunks.length && inp.hunks.every((h) => h.before.join(" ").replace(/\d+/g, "#") === h.after.join(" ").replace(/\d+/g, "#"))) reason = "date/counter update";
  else if (typoLevel) reason = "minor wording change";
  else if (!jobBoost && inp.sourceType === "homepage" && chars < 60) reason = "layout-only change";
  return { score: s, reason };
}

/** Rule filter: below threshold → rejected with a human reason. */
export function ruleFilter(c: Pick<Change, "prescore">, reason: string, threshold = RULE_THRESHOLD_DEFAULT) {
  return c.prescore < threshold ? { rejected: true as const, reason } : { rejected: false as const };
}
