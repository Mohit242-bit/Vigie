// Replay 2025 builder (roadmap §10.2). Reads archived pages from .cache/wayback (see scripts/fetch-wayback.ts),
// runs the SAME engine + LLM gateway as the live app, and writes public/replays/ai-coding-2025.json.
//   npm run replay:build                # full (uses free LLM keys from .env.local; falls back to rules per item)
//   npm run replay:build -- --no-llm    # rules-only fixture
import fs from "node:fs";
import path from "node:path";
import { listCaptures, downsample, readCached } from "./wayback";
import { extractLines } from "@/lib/engine/extract";
import { checkQuality } from "@/lib/engine/quality";
import { sha256Hex } from "@/lib/hash";
import { waybackToIso, isoWeekKey, weekStart } from "@/lib/time";
import { makeChange, mergeTriage, triageInputFor, analyzeInputFor, buildAnalysis, signalsText, categoryHint, type SnapshotLite } from "@/lib/rivals/pipeline";
import { buildIcpTerms, libraryKey } from "@/lib/rivals/hypothesisLibrary";
import { runTask } from "@/lib/llm/gateway.server";
import { rulesFor } from "@/lib/llm/rules";
import type { TriageOut, AnalyzeOut, Task, Tier } from "@/lib/llm/schemas";
import type { Change, FounderProfile, Rival, Source } from "@/lib/types";
import type { ReplayFixture } from "@/lib/replay/types";
import demo from "@/data/demo/workspace.json";

try { process.loadEnvFile(".env.local"); } catch { /* no env file: rules-only fallback */ }
// a local build uses your own keys: the public per-IP/global caps do not apply
process.env.AI_DAILY_CALLS_PER_IP ??= "100000"; process.env.AI_DAILY_CALLS_GLOBAL ??= "100000";
const NO_LLM = process.argv.includes("--no-llm");

interface Cfg { id: string; title: string; from: string; to: string; maxSnapshotsPerSource: number; rivals: { id: string; name: string; domain: string; sources: { id: string; type: Source["type"]; url: string }[] }[] }
const cfg = JSON.parse(fs.readFileSync(process.env.REPLAY_CONFIG ?? "scripts/replay.config.json", "utf8")) as Cfg;
const OUT_DIR = process.env.REPLAY_OUT_DIR ?? "public/replays";
const OUT = path.join(OUT_DIR, `${cfg.id}.json`);
const LLM_CACHE = process.env.LLM_CACHE ?? ".cache/llm";
fs.mkdirSync(LLM_CACHE, { recursive: true });

const stats = { listed: 0, fetched: 0, valid: 0, changes: 0, ruleRejected: 0, aiRejected: 0, surfaced: 0, calls: 0, tokensIn: 0, tokensOut: 0 };
const models = { triage: "rules", analysis: "rules" };

async function llm<T>(task: Task, tier: Tier, input: unknown): Promise<{ data: T | null; model: string }> {
  const key = await sha256Hex(`${task}|${tier}|${JSON.stringify(input)}`);
  const f = path.join(LLM_CACHE, `${key}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  if (NO_LLM) return { data: null, model: "rules" };
  const r = await runTask({ task, tier, input, ip: "replay-build", noCache: true });
  if (!r.ok) { console.log(`   (${task}: ${r.error} → rules fallback for this item; not cached, re-run to retry)`); return { data: null, model: "rules" }; }
  stats.calls++; stats.tokensIn += r.meta.tokensIn; stats.tokensOut += r.meta.tokensOut;
  const out = { data: r.data as T, model: `${r.meta.provider}/${r.meta.model}` };
  fs.writeFileSync(f, JSON.stringify(out));
  return out;
}

const viewUrl = (ts: string, url: string) => `https://web.archive.org/web/${ts}/${url}`;

function trim(c: Change): Change {
  const cut = (xs: string[]) => xs.slice(0, 14).map((l) => (l.length > 300 ? l.slice(0, 300) + "…" : l));
  return { ...c, hunks: c.hunks.slice(0, 6).map((h) => ({ before: cut(h.before), after: cut(h.after), contextBefore: cut(h.contextBefore).slice(0, 2), contextAfter: cut(h.contextAfter).slice(0, 2) })) };
}

async function main() {
  const profile = demo.profile as FounderProfile;
  const icpTerms = buildIcpTerms(profile.sectorTags, profile.icpText);
  const rivals: Rival[] = cfg.rivals.map((r) => ({ id: r.id, name: r.name, domain: r.domain }));
  const sources: Source[] = [];
  let changes: Change[] = [];

  // 1) diff archived snapshots per source
  for (const r of cfg.rivals) for (const s of r.sources) {
    sources.push({ id: s.id, rivalId: r.id, type: s.type, url: s.url, engine: "replay", enabled: true, status: "ok" });
    const all = await listCaptures(s.url, cfg.from, cfg.to, s.id);
    const caps = downsample(all, cfg.maxSnapshotsPerSource);
    stats.listed += all.length;
    let prev: SnapshotLite | null = null;
    let valid = 0, missing = 0, invalid = 0;
    for (const c of caps) {
      const html = readCached(c);
      if (!html) { missing++; continue; }
      stats.fetched++;
      const lines = extractLines(html);
      const q = checkQuality(lines, s.type);
      if (!q.valid) { invalid++; continue; }
      valid++; stats.valid++;
      const snap: SnapshotLite = { lines, hash: await sha256Hex(lines.join("\n")), at: waybackToIso(c.timestamp), viewUrl: viewUrl(c.timestamp, s.url) };
      if (prev && prev.hash !== snap.hash) {
        const ch = await makeChange({ source: s, rivalId: r.id, prev, next: snap });
        if (ch) changes.push(ch);
      }
      prev = snap;
    }
    console.log(`${s.id}: ${caps.length} selected, ${valid} valid, ${invalid} invalid, ${missing} not downloaded`);
  }
  changes.sort((a, b) => a.toAt.localeCompare(b.toAt));
  stats.changes = changes.length;

  // 2) stage-1 triage (cheap model) on rule-passing changes, batches of 15
  const rivalName = (id: string) => rivals.find((r) => r.id === id)!.name;
  const candidates = changes.filter((c) => c.status === "new");
  const triaged = new Map<string, Change>();
  for (let i = 0; i < candidates.length; i += 15) {
    const batch = candidates.slice(i, i + 15);
    const { input, aliases } = triageInputFor(batch, profile, rivalName, rivals.map((r) => r.name));
    const res = await llm<TriageOut>("triage", "cheap", input);
    const fallback = res.data ?? (rulesFor("triage", input) as TriageOut);
    if (res.data) models.triage = res.model;
    for (const c of mergeTriage(batch, aliases, fallback, res.data ? res.model : "rules")) triaged.set(c.id, c);
    console.log(`triage ${Math.min(i + 15, candidates.length)}/${candidates.length}`);
  }
  changes = changes.map((c) => triaged.get(c.id) ?? c);

  // 3) stage-2 analysis (deep model) on surfaced changes, in time order; tripwires armed at the change time
  const recent = new Map<string, string[]>();
  let n = 0;
  const surfaced = changes.filter((c) => c.status === "surfaced");
  for (const c of surfaced) {
    n++;
    const input = analyzeInputFor(c, profile, rivalName(c.rivalId), recent.get(c.rivalId) ?? [], icpTerms);
    const res = await llm<AnalyzeOut>("analyze", "deep", input);
    const out = res.data ?? (rulesFor("analyze", input) as AnalyzeOut);
    if (res.data) models.analysis = res.model;
    c.analysis = buildAnalysis(c, out, res.data ? res.model : "rules", icpTerms, c.toAt);
    recent.set(c.rivalId, [...(recent.get(c.rivalId) ?? []), `${c.toAt.slice(0, 10)}: ${signalsText(c) || c.analysis.summary.slice(0, 80)}`]);
    console.log(`analyze ${n}/${surfaced.length} ${rivalName(c.rivalId)} ${c.toAt.slice(0, 10)} (${c.analysis.model}, ${c.analysis.verifiedQuoteCount} verified quotes)`);
  }
  stats.ruleRejected = changes.filter((c) => c.status === "rule_rejected").length;
  stats.aiRejected = changes.filter((c) => c.status === "ai_rejected").length;
  stats.surfaced = surfaced.length;

  // 4) weeks (ISO, Mon–Sun) covering the whole period
  const byWeek = new Map<string, string[]>();
  for (const c of changes) byWeek.set(isoWeekKey(c.toAt), [...(byWeek.get(isoWeekKey(c.toAt)) ?? []), c.id]);
  const weeks: ReplayFixture["weeks"] = [];
  for (let d = weekStart(isoWeekKey(`${cfg.from.slice(0, 4)}-${cfg.from.slice(4, 6)}-${cfg.from.slice(6, 8)}T00:00:00Z`)); d.getTime() <= Date.parse(`${cfg.to.slice(0, 4)}-${cfg.to.slice(4, 6)}-${cfg.to.slice(6, 8)}T23:59:59Z`); d = new Date(d.getTime() + 7 * 86_400_000)) {
    const key = isoWeekKey(d.toISOString());
    weeks.push({ week: key, start: d.toISOString(), changeIds: byWeek.get(key) ?? [] });
  }
  const bookmarks = [...surfaced].sort((a, b) => b.prescore - a.prescore).slice(0, 5).sort((a, b) => a.toAt.localeCompare(b.toAt))
    .map((c) => ({ week: isoWeekKey(c.toAt), label: `${rivalName(c.rivalId)} · ${categoryHint(c)}${signalsText(c) ? ": " + signalsText(c).slice(0, 70) : ""}` }));
  const labelsFile = path.join(OUT_DIR, `${cfg.id}.labels.json`);

  const fixture: ReplayFixture = {
    id: cfg.id, title: cfg.title, generatedAt: new Date().toISOString(),
    disclaimer: "Public pages archived by the Internet Archive. Not affiliated with the companies shown. Explanations are hypotheses, not facts.",
    founder: profile, rivals, sources, stats, weeks, changes: changes.map(trim), bookmarks,
    labels: fs.existsSync(labelsFile) ? JSON.parse(fs.readFileSync(labelsFile, "utf8")) : {}, models,
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(fixture));
  console.log(`\nwrote ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`, stats, models);
  void libraryKey;
}
main().catch((e) => { console.error(e); process.exit(1); });
