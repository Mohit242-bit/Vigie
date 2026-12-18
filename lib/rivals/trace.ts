// "How this card was made": a compact record, captured while the card is built, of what each step did. Triage is batched, so its
// step says how many changes shared the call. Older cards have no trace and simply do not show the block.
import type { Change } from "@/lib/types";
import type { LLMMeta } from "@/lib/llm/client";

export interface TraceStep { provider: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; cached: boolean; rules: boolean; attempts: number; batch?: number }
export interface Trace { prescore: number; changedLines: number; signals: string[]; triage?: TraceStep; analyze?: TraceStep; quotes?: { verified: number; total: number } }

export function stepFrom(meta: LLMMeta, usedRules: boolean, batch?: number): TraceStep {
  return { provider: meta.provider, model: meta.model, tokensIn: meta.tokensIn, tokensOut: meta.tokensOut, latencyMs: meta.latencyMs, cached: meta.cached, rules: usedRules, attempts: meta.attempts, ...(batch ? { batch } : {}) };
}

/** The starting trace: what plain code saw before any model was asked. */
export function startTrace(c: Pick<Change, "hunks" | "prescore" | "signals">): Trace {
  const s = c.signals;
  const signals = [
    ...(s.priceChanges.length ? [`${s.priceChanges.length} price change${s.priceChanges.length === 1 ? "" : "s"}`] : []),
    ...(s.planChanges.length ? [`${s.planChanges.length} plan change${s.planChanges.length === 1 ? "" : "s"}`] : []),
    ...(s.jobDelta ? ["hiring change"] : []),
    ...(s.keywordHits.length ? [`keywords: ${s.keywordHits.slice(0, 4).join(", ")}`] : []),
  ];
  return { prescore: Math.round(c.prescore * 100) / 100, changedLines: c.hunks.reduce((n, h) => n + h.before.length + h.after.length, 0), signals };
}

const who = (s: TraceStep) => (s.rules ? "plain rules (no model answered)" : `${s.model} via ${s.provider}${s.cached ? ", recorded answer" : ""}`);
const cost = (s: TraceStep) => (s.rules || s.cached ? "" : `, ${s.tokensIn + s.tokensOut} tokens, ${(s.latencyMs / 1000).toFixed(1)} s${s.attempts > 1 ? `, ${s.attempts} attempts` : ""}`);

/** Plain-language steps for the card. */
export function describeTrace(t: Trace): string[] {
  const out = [`Page text changed: ${t.changedLines} line${t.changedLines === 1 ? " differs" : "s differ"}. Plain code found ${t.signals.length ? t.signals.join("; ") : "no price, plan or hiring signal"} (pre-score ${t.prescore}).`];
  if (t.triage) out.push(`Triage: ${who(t.triage)}${t.triage.batch && t.triage.batch > 1 ? `, in one call with ${t.triage.batch - 1} other change${t.triage.batch === 2 ? "" : "s"}` : ""}${cost(t.triage)}. It decided this was worth showing.`);
  if (t.analyze) out.push(`Analysis: ${who(t.analyze)}${cost(t.analyze)}. It wrote the competing explanations and the tripwires.`);
  if (t.quotes) out.push(`Quote check (plain code): ${t.quotes.verified} of ${t.quotes.total} quote${t.quotes.total === 1 ? "" : "s"} found word for word on the page.`);
  out.push("Your call comes next. Nothing else happens without it.");
  return out;
}
