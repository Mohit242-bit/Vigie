"use client";
// Browser-orchestrated weekly scan for Rivals (roadmap §9). Server routes stay stateless; state lives in Dexie.
import { resolveBeliefs } from "@/lib/rivals/resolve";
import { getDB } from "@/lib/db";
import { newId } from "@/lib/ids";
import { sha256Hex } from "@/lib/hash";
import { callLLM } from "@/lib/llm/client";
import { startTrace, stepFrom } from "@/lib/rivals/trace";
import { addRejection } from "@/lib/store";
import { buildIcpTerms } from "@/lib/rivals/hypothesisLibrary";
import { makeChange, triageInputFor, mergeTriage, analyzeInputFor, buildAnalysis, signalsText, type SnapshotLite } from "@/lib/rivals/pipeline";
import { evaluateTripwires } from "@/lib/rivals/tripwires";
import { buildMemory, learnThreshold } from "@/lib/engine/learn";
import { jobHunkLines } from "@/lib/engine/jobs";
import { DEMO_WEEKS, demoLines, demoWeekIso, isDemoUrl } from "@/lib/demoRivals";
import { recentBaseline } from "@/lib/engine/entries";
import type { AnalyzeOut, TriageOut } from "@/lib/llm/schemas";
import type { Change, JobPosting, Run, Snapshot, Source } from "@/lib/types";

export interface ScanProgress { step: string; detail?: string }

async function fetchSource(s: Source): Promise<{ lines: string[]; valid: boolean; reason?: string; jobs?: JobPosting[]; finalUrl?: string; error?: string }> {
  if (s.type === "jobs" && s.ats) {
    const r = await (await fetch(`/api/jobs?kind=${s.ats.kind}&slug=${encodeURIComponent(s.ats.slug)}`)).json();
    if (!r.ok) return { lines: [], valid: false, error: r.error };
    const jobs = r.jobs as JobPosting[];
    return { lines: jobs.map((j) => `${j.title} | ${j.location}`).sort(), valid: jobs.length > 0, reason: jobs.length ? undefined : "no jobs", jobs };
  }
  const r = await (await fetch("/api/fetch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: s.url, sourceType: s.type }) })).json();
  if (!r.ok) return { lines: [], valid: false, error: r.error ?? "fetch_failed" };
  return { lines: r.lines, valid: r.valid, reason: r.invalidReason, finalUrl: r.finalUrl };
}

/** The entries a changelog or blog dates in the last 30 days, as one change against the page without them. Null when none are dated. */
async function firstLookChange(s: Source, lines: string[], snap: Snapshot): Promise<Change | null> {
  const b = recentBaseline(lines, new Date(snap.fetchedAt));
  if (!b) return null;
  const prev: SnapshotLite = { lines: b.prevLines, hash: await sha256Hex(b.prevLines.join("\n")), at: b.since };
  const ch = await makeChange({ source: s, rivalId: s.rivalId, prev, next: { lines, hash: snap.hash, at: snap.fetchedAt }, noPrices: true });
  return ch && { ...ch, basis: "dated_entries", entries: b.entries.map((e) => ({ date: e.date, title: e.title })) };
}

/** One weekly scan of all enabled rival sources. Failures are per-source and never abort the run. */
export async function runRivalsScan(onProgress: (p: ScanProgress) => void = () => {}): Promise<Run> {
  const db = getDB();
  const profile = await db.profile.get("me");
  if (!profile) throw new Error("Set up your profile first.");
  const run: Run = { id: newId("run"), startedAt: new Date().toISOString(), lenses: ["rivals"], status: "running", counters: { read: 0, kept: 0, needYou: 0 }, steps: [] };
  await db.runs.add(run);
  const rivals = await db.rivals.toArray();
  const sources = (await db.sources.toArray()).filter((s) => s.enabled);
  const rivalName = (id: string) => rivals.find((r) => r.id === id)?.name ?? "rival";
  const icpTerms = buildIcpTerms(profile.sectorTags, profile.icpText);
  const created: Change[] = [];
  const simNow = new Map<string, string>(); // rival id → simulated "now" (demo rivals only; real rivals use the real clock)
  // First look: one dated page per rival (its changelog, else its blog), so a first scan stays a handful of AI calls.
  const firstLook = new Set(rivals.flatMap((r) => {
    const mine = sources.filter((s) => s.rivalId === r.id && !isDemoUrl(s.url));
    const pick = mine.find((s) => s.type === "changelog") ?? mine.find((s) => s.type === "blog");
    return pick ? [pick.id] : [];
  }));

  for (const s of sources) {
    onProgress({ step: `Reading ${rivalName(s.rivalId)} · ${s.type}`, detail: s.url });
    try {
      // Demo sources are fictional pages on a simulated calendar: scan N reads week N. Everything else is a real fetch.
      const demo = isDemoUrl(s.url);
      const week = demo ? Math.min(await db.snapshots.where("sourceId").equals(s.id).count(), DEMO_WEEKS - 1) : 0;
      const got = demo ? ({ lines: demoLines(s.url, week) ?? [], valid: true } as Awaited<ReturnType<typeof fetchSource>>) : await fetchSource(s);
      if (got.error || !got.valid) {
        await db.sources.update(s.id, { status: got.error?.includes("robots") ? "blocked_robots" : got.error ? "fetch_error" : "invalid_snapshot", lastCheckedAt: new Date().toISOString() });
        continue;
      }
      run.counters.read++;
      const hash = await sha256Hex(got.lines.join("\n"));
      const prevSnap = (await db.snapshots.where("sourceId").equals(s.id).filter((x) => x.valid).sortBy("fetchedAt")).pop();
      const snap: Snapshot & { jobs?: JobPosting[] } = { id: newId("snap"), sourceId: s.id, fetchedAt: demo ? demoWeekIso(week) : new Date().toISOString(), hash, lines: got.lines, valid: true };
      if (demo) simNow.set(s.rivalId, snap.fetchedAt);
      await db.snapshots.add(snap);
      await db.sources.update(s.id, { status: "ok", lastCheckedAt: snap.fetchedAt });
      if (!prevSnap && firstLook.has(s.id)) {
        // First look at a real rival: its changelog dates its own entries, so what it shipped in the last 30 days is a real change today.
        const first = await firstLookChange(s, got.lines, snap);
        if (first) { await db.changes.put(first); created.push(first); }
        continue;
      }
      if (!prevSnap || prevSnap.hash === hash) continue;
      const allChanges = await db.changes.toArray();
      const decisions = await db.decisions.toArray();
      const { threshold } = learnThreshold(s.id, allChanges, decisions, rivalName(s.rivalId));
      const lite = (x: Snapshot): SnapshotLite => ({ lines: x.lines, hash: x.hash, at: x.fetchedAt });
      let prevJobs: JobPosting[] | undefined;
      if (s.type === "jobs" && got.jobs) prevJobs = (await db.settings.get(`jobs:${s.id}`))?.value as JobPosting[] | undefined;
      if (s.type === "jobs" && got.jobs) await db.settings.put({ key: `jobs:${s.id}`, value: got.jobs });
      const ch = await makeChange({ source: s, rivalId: s.rivalId, prev: lite(prevSnap), next: lite(snap), prevJobs, nextJobs: got.jobs, threshold });
      if (!ch) continue;
      await db.changes.put(ch);
      created.push(ch);
    } catch (e) {
      await db.sources.update(s.id, { status: "fetch_error", lastCheckedAt: new Date().toISOString() });
      onProgress({ step: `Skipped ${s.url}`, detail: e instanceof Error ? e.message : "error" });
    }
  }

  // rule rejections go to the log
  for (const c of created.filter((c) => c.status === "rule_rejected")) await addRejection("rivals", c.id, "rule", c.rejectReason ?? "low importance");
  const candidates = created.filter((c) => c.status === "new");
  const memory = buildMemory(await db.changes.toArray(), await db.decisions.toArray(), rivals);
  const surfaced: Change[] = [];
  for (let i = 0; i < candidates.length; i += 15) {
    const batch = candidates.slice(i, i + 15);
    onProgress({ step: `Triage ${Math.min(i + 15, candidates.length)}/${candidates.length}` });
    const { input, aliases } = triageInputFor(batch, profile, rivalName, rivals.map((r) => r.name), batch.flatMap((c) => memory(c)).slice(0, 3));
    const res = await callLLM<TriageOut>("triage", "cheap", input, { runId: run.id, onWait: (sec) => onProgress({ step: `Free models are busy: waiting ${sec} s for a slot` }) });
    const merged = mergeTriage(batch, aliases, res.data, res.usedRules ? "rules" : res.meta.model);
    for (const c of merged) {
      c.trace = { ...startTrace(c), triage: stepFrom(res.meta, res.usedRules, batch.length) };
      await db.changes.put(c);
      if (c.status === "ai_rejected") await addRejection("rivals", c.id, "ai", c.rejectReason ?? "ignored");
      else surfaced.push(c);
    }
  }
  for (const [i, c] of surfaced.entries()) {
    onProgress({ step: `Analyzing ${i + 1}/${surfaced.length}`, detail: rivalName(c.rivalId) });
    const recent = (await db.changes.where("rivalId").equals(c.rivalId).toArray()).filter((x) => x.id !== c.id && x.analysis).slice(-5).map((x) => `${x.toAt.slice(0, 10)}: ${signalsText(x)}`);
    const res = await callLLM<AnalyzeOut>("analyze", "deep", analyzeInputFor(c, profile, rivalName(c.rivalId), recent, icpTerms), { runId: run.id, onWait: (sec) => onProgress({ step: `Free models are busy: waiting ${sec} s for a slot`, detail: rivalName(c.rivalId) }) });
    c.analysis = buildAnalysis(c, res.data, res.usedRules ? "rules" : res.meta.model, icpTerms, simNow.get(c.rivalId) ?? new Date().toISOString());
    c.trace = { ...(c.trace ?? startTrace(c)), analyze: stepFrom(res.meta, res.usedRules), quotes: { verified: c.analysis.evidence.filter((e) => e.verified).length, total: c.analysis.evidence.length } };
    await db.changes.put(c);
    for (const h of c.analysis.hypotheses) { await db.hypotheses.put(h); for (const t of h.tripwires) await db.tripwires.put(t); }
    run.counters.needYou++;
  }

  // tripwires: only newly delivered changes can fire them
  const armed = await db.tripwires.where("status").equals("armed").toArray();
  if (armed.length) {
    const all = await db.changes.toArray();
    const origins = new Map(all.map((c) => [c.id, c]));
    for (const rv of rivals) {
      const mine = armed.filter((t) => t.rivalId === rv.id);
      if (!mine.length) continue;
      const now = new Date(simNow.get(rv.id) ?? Date.now());
      const res = evaluateTripwires(mine, created.filter((c) => c.rivalId === rv.id && c.status !== "rule_rejected"), now, origins);
      for (const f of res.fired) await db.tripwires.update(f.tripwireId, { status: "fired", firedByChangeId: f.changeId, firedAt: now.toISOString() });
      for (const id of res.expired) await db.tripwires.update(id, { status: "expired" });
    }
  }

  await resolveBeliefs(db); // a call the founder made earlier may have just been settled by a tripwire
  run.counters.kept = surfaced.length;
  run.status = "done"; run.finishedAt = new Date().toISOString();
  await db.runs.put(run);
  void jobHunkLines;
  return run;
}
