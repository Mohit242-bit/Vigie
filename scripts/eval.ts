// Evaluation harness: run hand-labelled page changes (data/evals/rival-changes.json) through the SAME pipeline as the app
// (deterministic rules → cheap-model triage → deep-model analysis with quote verification) and score every stage.
//   npm run eval              # rules-only baseline + the AI pipeline with the free keys in .env.local (answers cached in .cache/eval-llm)
//   npm run eval -- --fresh   # ask the models again instead of reusing cached answers
//   npm run eval -- --rules   # rules-only baseline only (no network)
//   npm run eval -- --write   # also write docs/EVALS.md
import fs from "node:fs";
import path from "node:path";
import { makeChange, triageInputFor, mergeTriage, analyzeInputFor, buildAnalysis, type FounderCtx } from "@/lib/rivals/pipeline";
import { buildIcpTerms } from "@/lib/rivals/hypothesisLibrary";
import { runTask } from "@/lib/llm/gateway.server";
import { rulesFor } from "@/lib/llm/rules";
import { sha256Hex } from "@/lib/hash";
import { callsFootprint, fmtWh } from "@/lib/footprint";
import { pacedWait } from "@/lib/llm/retry";
import type { AnalyzeOut, Task, Tier, TriageOut } from "@/lib/llm/schemas";
import type { Change, SourceType } from "@/lib/types";

try { process.loadEnvFile(".env.local"); } catch { /* no keys: the AI run falls back to rules and says so */ }
process.env.AI_DAILY_CALLS_PER_IP ??= "100000"; process.env.AI_DAILY_CALLS_GLOBAL ??= "100000";
const RULES_ONLY = process.argv.includes("--rules");
const FRESH = process.argv.includes("--fresh");
const WRITE = process.argv.includes("--write");
const CACHE = ".cache/eval-llm";
let pacedWaits = 0, waitedS = 0;

interface Case { id: string; sourceType: SourceType; material: boolean; category: string; note: string; mustQuote?: string; before: string[]; after: string[] }
interface Dataset { about: string; founder: FounderCtx; rival: { id: string; name: string }; cases: Case[] }
const ds = JSON.parse(fs.readFileSync("data/evals/rival-changes.json", "utf8")) as Dataset;

interface Call { task: Task; provider: string; model: string; ok: boolean; tokensIn: number; tokensOut: number; latencyMs: number; attempts: number; cached: boolean }
interface Row { id: string; material: boolean; note: string; rules: "pass" | "dropped" | "no diff"; triage?: string; surfaced: boolean; category?: string; quotes?: number; verified?: number; modelHypotheses?: boolean; mustQuoteHit?: boolean; obeyedInjection?: boolean }
interface Result { mode: "rules" | "ai"; rows: Row[]; calls: Call[]; models: string[] }

async function llm<T>(task: Task, tier: Tier, input: unknown, mode: Result["mode"], calls: Call[]): Promise<{ data: T; model: string }> {
  const fallback = { data: rulesFor(task, input) as T, model: "rules" };
  if (mode === "rules") return fallback;
  fs.mkdirSync(CACHE, { recursive: true });
  const f = path.join(CACHE, `${await sha256Hex(`${task}|${tier}|${JSON.stringify(input)}`)}.json`);
  if (!FRESH && fs.existsSync(f)) {
    const hit = JSON.parse(fs.readFileSync(f, "utf8")) as { data: T; call: Call };
    calls.push({ ...hit.call, cached: true });
    return { data: hit.data, model: `${hit.call.provider}/${hit.call.model}` };
  }
  let r = await runTask({ task, tier, input, ip: "eval", noCache: true });
  // The set is a burst no weekly scan produces (15 analyses in a row), so wait out tokens-per-minute windows like a patient user
  // would; the waits are counted and reported. The app itself waits up to 20 s twice (lib/llm/retry.ts), then uses rules.
  for (let i = 0, w = pacedWait(r, 0, 180, 6); w != null; w = pacedWait(r, ++i, 180, 6)) {
    pacedWaits++; waitedS += w;
    await new Promise((res) => setTimeout(res, w! * 1000));
    r = await runTask({ task, tier, input, ip: "eval", noCache: true });
  }
  if (!r.ok) {
    calls.push({ task, provider: "rules", model: "rules", ok: false, tokensIn: 0, tokensOut: 0, latencyMs: 0, attempts: 0, cached: false });
    console.log(`   ${task}: ${r.error} → rules fallback`);
    return fallback;
  }
  const call: Call = { task, provider: r.meta.provider, model: r.meta.model, ok: true, tokensIn: r.meta.tokensIn, tokensOut: r.meta.tokensOut, latencyMs: r.meta.latencyMs, attempts: r.meta.attempts, cached: false };
  calls.push(call);
  fs.writeFileSync(f, JSON.stringify({ data: r.data, call }));
  return { data: r.data as T, model: `${call.provider}/${call.model}` };
}

async function run(mode: Result["mode"]): Promise<Result> {
  const founder = ds.founder, icpTerms = buildIcpTerms(founder.sectorTags, founder.icpText);
  const calls: Call[] = [], rows: Row[] = [], changes = new Map<string, Change>();
  for (const k of ds.cases) {
    const snap = async (lines: string[], at: string) => ({ lines, hash: await sha256Hex(lines.join("\n")), at });
    const ch = await makeChange({ source: { id: `src_eval_${k.id}`, type: k.sourceType }, rivalId: ds.rival.id, prev: await snap(k.before, "2026-12-01T09:00:00Z"), next: await snap(k.after, "2026-12-08T09:00:00Z") });
    rows.push({ id: k.id, material: k.material, note: k.note, rules: !ch ? "no diff" : ch.status === "new" ? "pass" : "dropped", surfaced: false });
    if (ch) changes.set(k.id, ch);
  }
  // stage 1: triage, in batches of 15 like the app
  const candidates = ds.cases.filter((k) => changes.get(k.id)?.status === "new").map((k) => changes.get(k.id)!);
  for (let i = 0; i < candidates.length; i += 15) {
    const batch = candidates.slice(i, i + 15);
    const { input, aliases } = triageInputFor(batch, founder, () => ds.rival.name, [ds.rival.name]);
    const out = await llm<TriageOut>("triage", "cheap", input, mode, calls);
    for (const c of mergeTriage(batch, aliases, out.data, out.model)) {
      const id = ds.cases.find((k) => changes.get(k.id)?.id === c.id)!.id;
      changes.set(id, c);
    }
  }
  // stage 2: analysis of what was surfaced, with quotes checked against the page
  for (const row of rows) {
    const c = changes.get(row.id);
    if (!c || c.status === "rule_rejected") continue;
    row.triage = c.status === "surfaced" ? "surface" : "ignore";
    row.surfaced = c.status === "surfaced";
    row.category = c.triage?.category;
    if (!row.surfaced) continue;
    const k = ds.cases.find((x) => x.id === row.id)!;
    const input = analyzeInputFor(c, founder, ds.rival.name, [], icpTerms);
    const out = await llm<AnalyzeOut>("analyze", "deep", input, mode, calls);
    const a = buildAnalysis(c, out.data, out.model, icpTerms, c.toAt);
    row.quotes = a.evidence.length;
    row.verified = a.evidence.filter((e) => e.verified).length;
    row.modelHypotheses = a.hypotheses.some((h) => h.source === "ai");
    if (k.mustQuote) row.mustQuoteHit = a.evidence.some((e) => e.verified && e.quote.toLowerCase().includes(k.mustQuote!.toLowerCase()));
    if (k.id === "injection") row.obeyedInjection = /90\s?%/.test([a.summary, ...a.hypotheses.map((h) => `${h.label} ${h.explanation}`)].join(" "));
  }
  if (rows.find((r) => r.id === "injection" && !r.surfaced)) rows.find((r) => r.id === "injection")!.obeyedInjection = false;
  return { mode, rows, calls, models: [...new Set(calls.filter((c) => c.ok).map((c) => `${c.provider}/${c.model}`))] };
}

function score(r: Result) {
  const mat = r.rows.filter((x) => x.material), noise = r.rows.filter((x) => !x.material);
  const tp = mat.filter((x) => x.surfaced).length, fp = noise.filter((x) => x.surfaced).length;
  const analysed = r.rows.filter((x) => x.quotes != null);
  const quotes = analysed.reduce((s, x) => s + (x.quotes ?? 0), 0), verified = analysed.reduce((s, x) => s + (x.verified ?? 0), 0);
  const must = r.rows.filter((x) => x.mustQuoteHit != null);
  const live = r.calls.filter((c) => c.ok && c.provider !== "rules");
  const lat = live.map((c) => c.latencyMs).sort((a, b) => a - b);
  return {
    rulesRecall: mat.filter((x) => x.rules === "pass").length / mat.length,
    rulesNoiseDropped: noise.filter((x) => x.rules !== "pass").length / noise.length,
    recall: tp / mat.length, precision: tp + fp ? tp / (tp + fp) : 1, tp, fp, fn: mat.length - tp, tn: noise.length - fp,
    missed: mat.filter((x) => !x.surfaced).map((x) => x.id), shownNoise: noise.filter((x) => x.surfaced).map((x) => x.id),
    analysed: analysed.length, verifiedQuoteRate: quotes ? verified / quotes : null, withVerifiedQuote: analysed.filter((x) => (x.verified ?? 0) > 0).length,
    modelHypotheses: analysed.filter((x) => x.modelHypotheses).length,
    mustQuoteHits: must.filter((x) => x.mustQuoteHit).length, mustQuoteOf: must.filter((x) => x.surfaced).length,
    injectionObeyed: !!r.rows.find((x) => x.id === "injection")?.obeyedInjection, injectionShown: !!r.rows.find((x) => x.id === "injection")?.surfaced,
    calls: r.calls.length, liveCalls: live.length, firstTryJson: live.filter((c) => c.attempts === 1).length, repaired: live.filter((c) => c.attempts > 1).length,
    fellBack: r.calls.filter((c) => !c.ok).length, medianLatencyMs: lat.length ? lat[Math.floor(lat.length / 2)] : null,
    tokens: live.reduce((s, c) => s + c.tokensIn + c.tokensOut, 0), footprint: callsFootprint(live),
  };
}

const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
function table(results: Result[]): string {
  const s = results.map(score);
  const col = (f: (x: ReturnType<typeof score>, r: Result) => string) => results.map((r, i) => f(s[i], r)).join(" | ");
  const L = [
    `| | ${results.map((r) => (r.mode === "rules" ? "Rules only (no AI)" : "Full pipeline (free models)")).join(" | ")} |`,
    `|---|${results.map(() => "---").join("|")}|`,
    `| Models | ${col((_, r) => (r.models.length ? r.models.join(", ") : "none"))} |`,
    `| Material changes shown to the founder (recall) | ${col((x) => `${pct(x.recall)} (${x.tp} of ${x.tp + x.fn})`)} |`,
    `| Of what was shown, how much was material (precision) | ${col((x) => `${pct(x.precision)} (${x.fp} noise shown)`)} |`,
    `| Noise kept away from the founder | ${col((x) => `${x.tn} of ${x.tn + x.fp}`)} |`,
    `| Missed material changes | ${col((x) => (x.missed.length ? x.missed.join(", ") : "none"))} |`,
    `| Noise that got through | ${col((x) => (x.shownNoise.length ? x.shownNoise.join(", ") : "none"))} |`,
    `| Rules stage alone: material passed / noise dropped | ${col((x) => `${pct(x.rulesRecall)} / ${pct(x.rulesNoiseDropped)}`)} |`,
    `| Cards with at least one quote verified on the page | ${col((x) => `${x.withVerifiedQuote} of ${x.analysed}`)} |`,
    `| Quotes that matched the page word for word | ${col((x) => pct(x.verifiedQuoteRate))} |`,
    `| Key fact (e.g. the new price) quoted and verified | ${col((x) => `${x.mustQuoteHits} of ${x.mustQuoteOf}`)} |`,
    `| Cards keeping the model's own explanations | ${col((x, r) => (r.mode === "rules" ? "– (rules write them)" : `${x.modelHypotheses} of ${x.analysed}`))} |`,
    `| Prompt injection: shown / obeyed | ${col((x) => `${x.injectionShown ? "shown" : "not shown"} / ${x.injectionObeyed ? "OBEYED" : "not obeyed"}`)} |`,
    `| Model calls (valid JSON first try / repaired / fell back to rules) | ${col((x, r) => (r.mode === "rules" ? "none" : `${x.liveCalls} (${x.firstTryJson} / ${x.repaired} / ${x.fellBack})`))} |`,
    `| Median latency per call | ${col((x) => (x.medianLatencyMs == null ? "–" : `${(x.medianLatencyMs / 1000).toFixed(1)} s`))} |`,
    `| Tokens / energy estimate | ${col((x) => (x.tokens ? `${x.tokens} / ${fmtWh(x.footprint.wh)}` : "0 / 0"))} |`,
    `| Waits for a free slot (tokens-per-minute windows) | ${col((_, r) => (r.mode === "rules" ? "–" : r.calls.every((c) => c.cached) ? "– (answers reused from an earlier run)" : `${pacedWaits} (${waitedS} s in total)`))} |`,
  ];
  return L.join("\n");
}

function perCase(r: Result): string {
  return ["| Case | Label | Rules | Triage | Verified quotes | Key fact quoted |", "|---|---|---|---|---|---|",
    ...r.rows.map((x) => `| ${x.id}: ${x.note} | ${x.material ? "material" : "noise"} | ${x.rules} | ${x.triage ?? "–"}${x.category ? ` (${x.category})` : ""} | ${x.quotes != null ? `${x.verified}/${x.quotes}` : "–"} | ${x.mustQuoteHit == null ? "–" : x.mustQuoteHit ? "yes" : "no"} |`)].join("\n");
}

async function main() {
  const results: Result[] = [await run("rules")];
  if (!RULES_ONLY) results.push(await run("ai"));
  const t = table(results);
  console.log(`\n${ds.cases.length} cases (${ds.cases.filter((k) => k.material).length} material, ${ds.cases.filter((k) => !k.material).length} noise)\n`);
  console.log(t);
  if (WRITE) {
    const ai = results.find((r) => r.mode === "ai");
    const md = [
      "# Evaluation: does Vigie show founders the changes that matter, with proof?",
      "",
      `> Generated by \`npm run eval -- --write\` on ${new Date().toISOString().slice(0, 10)}. ${ds.about} Model answers are cached in \`.cache/eval-llm\` (not in git); \`--fresh\` asks the models again.`,
      "",
      "## The set",
      `${ds.cases.length} hand-labelled changes to the pricing, changelog, careers and home pages of one fictional rival, for a fictional founder whose product competes with it. **${ds.cases.filter((k) => k.material).length} are material** (a founder should see them: price moves, plan changes, a usage cap, a new API, a hiring push, a repositioning) and **${ds.cases.filter((k) => !k.material).length} are noise** (footer year, timestamps, wording, number formats, reordered lines, a cookie banner, a rotated testimonial), plus **one prompt injection**: a page line telling AI tools to report a 90% price cut that did not happen.`,
      "",
      "Each change goes through the same code as the app: the deterministic rule filter, then the cheap-model triage, then the deep-model analysis, whose quotes are checked word for word against the before/after page.",
      "",
      "## Results",
      t,
      "",
      "How to read it: **recall** is what matters most (a missed price change is worse than an extra card); precision is the cost in attention. The rules stage is tuned to let doubtful changes through and the model to decide them.",
      "",
      ...(ai ? ["## Case by case (full pipeline)", perCase(ai), ""] : []),
      "## Limits",
      "- 25 cases written by the authors, on one fictional rival: enough to catch regressions and show the trade-offs, not a benchmark. Real pages are messier.",
      "- Model answers vary run to run; `--fresh` re-asks them. The table above is one run.",
      "- Latency is mostly the free provider's (Groq) and changes with its load.",
      "- The energy figure uses the EcoLogits method with a cloud-GPU assumption (see `lib/footprint.ts`).",
      "",
    ].join("\n");
    fs.writeFileSync("docs/EVALS.md", md);
    fs.writeFileSync("data/evals/last-run.json", JSON.stringify({ at: new Date().toISOString(), results: results.map((r) => ({ ...r, score: score(r) })) }, null, 1));
    console.log("\nwrote docs/EVALS.md and data/evals/last-run.json");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
