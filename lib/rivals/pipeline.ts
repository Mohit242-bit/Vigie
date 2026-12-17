// Pure rivals pipeline helpers shared by the live scan (client) and the replay builder (script).
import type { Analysis, Change, ChangeCategory, EvidenceQuote, Hypothesis, JobPosting, PriceChange, Source, Tripwire } from "@/lib/types";
import type { AnalyzeIn, AnalyzeOut, TriageIn, TriageOut } from "@/lib/llm/schemas";
import { diffSnapshots, changeId, addedLines } from "@/lib/engine/diff";
import { diffPrices, extractPricePoints } from "@/lib/engine/prices";
import { jobDelta, jobHunkLines } from "@/lib/engine/jobs";
import { keywordHits, prescore, RULE_THRESHOLD_DEFAULT } from "@/lib/engine/prescore";
import { tidyQuote, verifyQuote } from "@/lib/engine/verify";
import { libraryHypotheses, libraryKey } from "./hypothesisLibrary";
import { validateTripwire } from "./tripwires";
import { newId } from "@/lib/ids";

export interface SnapshotLite { lines: string[]; hash: string; at: string; viewUrl?: string }

export interface MakeChangeArgs {
  source: Pick<Source, "id" | "type">; rivalId: string; prev: SnapshotLite; next: SnapshotLite;
  prevJobs?: JobPosting[]; nextJobs?: JobPosting[]; threshold?: number;
  /** Skip price signals: a changelog rebuilt from its dated entries shifts plan labels and would report false plan changes. */
  noPrices?: boolean;
}

/** Diff two snapshots into a Change with deterministic signals, pre-score and rule filter. Returns null when nothing changed. */
export async function makeChange(a: MakeChangeArgs): Promise<Change | null> {
  const { source } = a;
  let hunks = diffSnapshots(a.prev.lines, a.next.lines);
  let jd = undefined as Change["signals"]["jobDelta"];
  let priceChanges: PriceChange[] = [];
  if (source.type === "jobs" && a.prevJobs && a.nextJobs) {
    jd = jobDelta(a.prevJobs, a.nextJobs);
    if (!(jd.added.length > 0 || jd.removed.length >= 3)) return null;
    const lines = jobHunkLines(jd);
    hunks = [{ before: lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2)), after: lines.filter((l) => l.startsWith("+ ")).map((l) => l.slice(2)), contextBefore: [], contextAfter: [] }];
  } else {
    if (!hunks.length) return null;
    if (!a.noPrices) priceChanges = diffPrices(extractPricePoints(a.prev.lines), extractPricePoints(a.next.lines));
  }
  const planChanges = priceChanges.filter((p) => (p.kind === "added" || p.kind === "removed") && p.plan !== "(unlabelled)").map((p) => p.plan);
  const hits = keywordHits(hunks);
  const ps = prescore({ sourceType: source.type, hunks, priceChanges, planChanges, keywordHits: hits, jobDelta: jd });
  const rejected = ps.score < (a.threshold ?? RULE_THRESHOLD_DEFAULT);
  return {
    id: await changeId(source.id, a.prev.hash, a.next.hash),
    rivalId: a.rivalId, sourceId: source.id, sourceType: source.type,
    fromAt: a.prev.at, toAt: a.next.at, evidenceUrlBefore: a.prev.viewUrl, evidenceUrlAfter: a.next.viewUrl,
    hunks, signals: { priceChanges, planChanges, jobDelta: jd, keywordHits: hits },
    prescore: ps.score, status: rejected ? "rule_rejected" : "new", rejectReason: rejected ? ps.reason : undefined,
  };
}

export function categoryHint(c: Change): ChangeCategory {
  const real = c.signals.priceChanges.filter((p) => p.kind !== "currency_variant");
  if (real.some((p) => p.kind === "changed")) return "pricing";
  if (real.length) return "packaging";
  if (c.sourceType === "jobs") return "hiring";
  if (c.sourceType === "pricing") return "pricing";
  if (c.signals.keywordHits.some((k) => /launch|generally available|^ga$|beta|agent|api|integrates/.test(k))) return "feature";
  if (c.sourceType === "homepage") return "positioning";
  if (c.signals.keywordHits.some((k) => /partnership|acquir/.test(k))) return "partnership";
  return "other";
}

const SYM: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", INR: "₹" };
const money = (p?: { amount: number; currency: string; period: string }) => {
  if (!p) return "";
  if (p.amount < 0) return "custom pricing";
  if (p.amount === 0) return "free";
  const sym = SYM[p.currency];
  return `${sym ?? ""}${p.amount}${sym ? "" : " " + p.currency}${p.period === "month" ? "/mo" : p.period === "year" ? "/yr" : ""}`;
};
export function signalsText(c: Change): string {
  const parts: string[] = [];
  for (const p of c.signals.priceChanges) {
    if (p.kind === "changed") parts.push(`${p.plan}: ${money(p.from)} → ${money(p.to)}${p.pct != null ? ` (${p.pct > 0 ? "+" : ""}${p.pct}%)` : ""}`);
    else if (p.kind === "added") parts.push(`plan added: ${p.plan} (${money(p.to)})`);
    else if (p.kind === "removed") parts.push(`plan removed: ${p.plan}`);
    else parts.push("all prices changed currency (likely locale artifact)");
  }
  const jd = c.signals.jobDelta;
  if (jd) {
    const f = Object.entries(jd.byFunction).map(([k, v]) => `+${v} ${k}`).join(", ");
    parts.push(`jobs: ${jd.added.length} added, ${jd.removed.length} removed${f ? ` (${f})` : ""}${jd.newCountries.length ? `; new countries: ${jd.newCountries.join(", ")}` : ""}`);
  }
  if (c.signals.keywordHits.length) parts.push(`keywords: ${c.signals.keywordHits.join(", ")}`);
  return parts.join("; ");
}

const beforeText = (c: Change) => c.hunks.map((h) => h.before.join(" ⏎ ")).filter(Boolean).join(" ⏎⏎ ");
const afterText = (c: Change) => c.hunks.map((h) => h.after.join(" ⏎ ")).filter(Boolean).join(" ⏎⏎ ");

export interface FounderCtx { startupName: string; oneLiner: string; sectorTags: string[]; icpText: string }

export function triageInputFor(changes: Change[], founder: FounderCtx, rivalName: (id: string) => string, rivalNames: string[], examples?: TriageIn["examples"]): { input: TriageIn; aliases: Map<string, string> } {
  const aliases = new Map<string, string>();
  const items = changes.map((c, i) => {
    const alias = `C${i + 1}`;
    aliases.set(alias, c.id);
    return { alias, rival: rivalName(c.rivalId), sourceType: c.sourceType, signals: signalsText(c), before: beforeText(c), after: afterText(c), prescore: c.prescore, categoryHint: categoryHint(c) };
  });
  return { input: { founder: { startupName: founder.startupName, oneLiner: founder.oneLiner, sectorTags: founder.sectorTags, rivalNames }, examples, changes: items }, aliases };
}

/** Apply triage output. Unknown ids are dropped; ids the model forgot are surfaced (fail-open). */
export function mergeTriage(changes: Change[], aliases: Map<string, string>, out: TriageOut | null, model: string): Change[] {
  const byId = new Map<string, TriageOut["results"][number]>();
  for (const r of out?.results ?? []) {
    const id = aliases.get(r.id);
    if (id && !byId.has(id)) byId.set(id, r);
  }
  return changes.map((c) => {
    const r = byId.get(c.id);
    if (!r) return { ...c, status: "surfaced", triage: { decision: "surface", category: categoryHint(c), reason: "not triaged, shown to be safe", confidence: 0, model: "none" } };
    const triage = { decision: r.decision, category: r.category, reason: r.reason, confidence: r.confidence, model };
    return r.decision === "ignore" ? { ...c, status: "ai_rejected", rejectReason: r.reason, triage } : { ...c, status: "surfaced", triage };
  });
}

/** Verbatim candidate quotes for the rules-only path: "<plan line> <price line>" pairs, which verify across consecutive lines. */
export function evidenceCandidates(c: Change): string[] {
  const out: string[] = [];
  for (const p of c.signals.priceChanges) {
    if (p.kind === "changed" && p.to) out.push(`${p.plan} ${p.to.rawLine}`.slice(0, 300));
    else if (p.kind === "added" && p.to) out.push(`${p.plan} ${p.to.rawLine}`.slice(0, 300));
  }
  return out.slice(0, 5);
}

export function analyzeInputFor(c: Change, founder: FounderCtx, rivalName: string, recent: string[], icpTerms: string): AnalyzeIn {
  const key = libraryKey(c.triage?.category ?? categoryHint(c), c.signals.priceChanges);
  return {
    founder: { startupName: founder.startupName, oneLiner: founder.oneLiner, icpText: founder.icpText },
    rival: rivalName, sourceType: c.sourceType, fromAt: c.fromAt.slice(0, 10), toAt: c.toAt.slice(0, 10), signals: signalsText(c) || "none",
    recent: recent.slice(0, 5), librarySuggestions: libraryHypotheses(key, icpTerms).map((h) => h.label),
    before: beforeText(c), after: afterText(c), libraryKey: key, icpTerms, addedLines: c.hunks.flatMap(addedLines).slice(0, 10),
    evidenceCandidates: evidenceCandidates(c),
  };
}

/** Build the final Analysis: verify quotes, validate tripwires, top up from the library, assign ids. */
export function buildAnalysis(c: Change, out: AnalyzeOut, model: string, icpTerms: string, armedAt: string): Analysis {
  const beforeHay = c.hunks.flatMap((h) => [...h.contextBefore, ...h.before, ...h.contextAfter]);
  const afterHay = c.hunks.flatMap((h) => [...h.contextBefore, ...h.after, ...h.contextAfter]);
  const evidence: EvidenceQuote[] = out.evidence.map((raw) => {
    const e = { ...raw, quote: tidyQuote(raw.quote) };
    const [own, other, otherSide] = e.side === "before" ? [beforeHay, afterHay, "after" as const] : [afterHay, beforeHay, "before" as const];
    if (verifyQuote(e.quote, own)) return { quote: e.quote, side: e.side, verified: true };
    if (verifyQuote(e.quote, other)) return { quote: e.quote, side: otherSide, verified: true };
    return { quote: e.quote, side: e.side, verified: false };
  });
  const verifiedQuoteCount = evidence.filter((e) => e.verified).length;
  const key = libraryKey(c.triage?.category ?? categoryHint(c), c.signals.priceChanges);
  type Spec = { label: string; explanation: string; tripwires: Parameters<typeof validateTripwire>[0][]; source: "ai" | "library" };
  // The rules fallback answers from the same library, so its explanations are labelled as such, never as the model's.
  const origin = model === "rules" ? ("library" as const) : ("ai" as const);
  let specs: Spec[] = verifiedQuoteCount > 0 ? out.hypotheses.map((h) => ({ ...h, source: origin })) : [];
  const lib = libraryHypotheses(key, icpTerms);
  for (const l of lib) {
    if (specs.length >= 2 && verifiedQuoteCount > 0) break;
    if (specs.length >= 3) break;
    if (!specs.some((s) => s.label.toLowerCase() === l.label.toLowerCase())) specs.push({ ...l, source: "library" });
  }
  specs = specs.slice(0, 3);
  const hypotheses: Hypothesis[] = specs.map((s) => {
    const hid = newId("hy");
    const tws: Tripwire[] = s.tripwires.map((t) => validateTripwire(t)).filter((t): t is NonNullable<typeof t> => !!t).map((t) => ({
      id: newId("tw"), hypothesisId: hid, rivalId: c.rivalId, type: t.type, params: t.params, windowDays: t.windowDays, description: t.description, createdAt: armedAt, status: "armed" as const,
    }));
    if (!tws.length) {
      tws.push({ id: newId("tw"), hypothesisId: hid, rivalId: c.rivalId, type: "manual", params: { question: "What would convince you this is true?" }, windowDays: 30, description: "Founder check", createdAt: armedAt, status: "armed" });
    }
    return { id: hid, changeId: c.id, rivalId: c.rivalId, label: s.label, explanation: s.explanation, tripwires: tws, source: s.source };
  });
  return { summary: out.summary, evidence, hypotheses, implications: out.implications, questionsForFounder: out.questionsForFounder, model, verifiedQuoteCount };
}
