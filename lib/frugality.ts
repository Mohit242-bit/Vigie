// Frugality: how little AI a scan really needs. The funnel (rules → cheap triage → deep analysis) is compared with the obvious
// alternative, sending every page that was read, whole, to a large model. The comparison is deliberately conservative: one copy of
// each page (no before/after pair), a short fixed prompt, a short answer. It is an estimate and the card says so.
import type { Change, LLMCall, Run, Snapshot } from "@/lib/types";

export const NAIVE_PROMPT_TOKENS = 450; // instructions and schema every naive call would carry
export const NAIVE_ANSWER_TOKENS = 350; // one short answer per page
/** Rough token count for English page text (about four characters per token). */
export const tokensOfLines = (lines: string[]) => Math.ceil(lines.join("\n").length / 4);

export interface Frugality {
  scans: number;
  pagesRead: number;
  /** Pages read that had nothing new (free: a hash comparison). */
  unchanged: number;
  changesFound: number;
  droppedByRules: number;
  droppedByAi: number;
  /** Changes a human actually has to look at (surfaced, decided or put back). */
  reachedFounder: number;
  aiCalls: number;
  fromCache: number;
  rulesOnlyCalls: number;
  tokens: number;
  naiveTokens: number;
  /** Share of the naive token count that was never spent, or null when there is nothing to compare. */
  savedPct: number | null;
  byModel: { model: string; calls: number }[];
}

export function computeFrugality(input: { runs: Run[]; snapshots: Snapshot[]; changes: Change[]; calls: LLMCall[] }): Frugality {
  const { runs, snapshots, changes, calls } = input;
  const done = runs.filter((r) => r.status === "done");
  const pagesRead = done.reduce((n, r) => n + r.counters.read, 0);
  const changesFound = changes.length;

  const latest = new Map<string, Snapshot>();
  for (const s of snapshots) {
    if (!s.valid) continue;
    const cur = latest.get(s.sourceId);
    if (!cur || s.fetchedAt > cur.fetchedAt) latest.set(s.sourceId, s);
  }
  const pageTokens = [...latest.values()].map((s) => tokensOfLines(s.lines));
  const avgPage = pageTokens.length ? pageTokens.reduce((a, b) => a + b, 0) / pageTokens.length : 0;
  const naiveTokens = Math.round(pagesRead * (avgPage + NAIVE_PROMPT_TOKENS + NAIVE_ANSWER_TOKENS));

  const ai = calls.filter((c) => c.ok && c.provider !== "rules");
  const tokens = ai.reduce((n, c) => n + c.tokensIn + c.tokensOut, 0);
  const models = new Map<string, number>();
  for (const c of ai) models.set(`${c.provider}/${c.model}`, (models.get(`${c.provider}/${c.model}`) ?? 0) + 1);

  return {
    scans: done.length,
    pagesRead,
    unchanged: Math.max(0, pagesRead - changesFound),
    changesFound,
    droppedByRules: changes.filter((c) => c.status === "rule_rejected").length,
    droppedByAi: changes.filter((c) => c.status === "ai_rejected").length,
    reachedFounder: changes.filter((c) => c.status === "surfaced" || c.status === "decided" || c.status === "overturned").length,
    aiCalls: ai.length,
    fromCache: ai.filter((c) => c.cached).length,
    rulesOnlyCalls: calls.filter((c) => c.provider === "rules").length,
    tokens,
    naiveTokens,
    savedPct: naiveTokens > 0 ? Math.max(0, Math.floor((1 - tokens / naiveTokens) * 100)) : null, // rounded down: never over-claim
    byModel: [...models].map(([model, n]) => ({ model, calls: n })).sort((a, b) => b.calls - a.calls),
  };
}

export const compact = (n: number) => (n >= 10_000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));
