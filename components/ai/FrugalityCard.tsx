"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { compact, computeFrugality } from "@/lib/frugality";
import { callsFootprint, fmtWh, ledMinutes } from "@/lib/footprint";
import { Card } from "@/components/ui/bits";

/**
 * What the AI cost, in plain numbers: the funnel (rules → cheap triage → deep analysis) against sending every page whole to a
 * large model. Shown only once a scan has run. The comparison is an estimate and says how it was made.
 */
export function FrugalityCard() {
  const db = getDB();
  const runs = useLiveQuery(() => db.runs.toArray(), [], []) ?? [];
  const snapshots = useLiveQuery(() => db.snapshots.toArray(), [], []) ?? [];
  const changes = useLiveQuery(() => db.changes.toArray(), [], []) ?? [];
  const calls = useLiveQuery(() => db.llmCalls.toArray(), [], []) ?? [];
  const f = computeFrugality({ runs, snapshots, changes, calls });
  if (!f.scans) return null;
  const sentToModel = f.changesFound - f.droppedByRules;
  const fp = callsFootprint(calls);
  const g = fp.gCo2 < 1 ? fp.gCo2.toFixed(2) : fp.gCo2.toFixed(1);
  const allCached = f.aiCalls > 0 && f.fromCache === f.aiCalls;
  return (
    <Card className="mt-6 text-sm" data-testid="frugality" role="region" aria-label="What the AI cost">
      <h2 className="font-medium">What the AI cost: free tiers only</h2>
      <p className="mt-1 text-stone-700">
        {f.scans} scan{f.scans > 1 ? "s" : ""} read {f.pagesRead} pages. {f.unchanged} had nothing new (a hash check, no AI) and {f.droppedByRules} change{f.droppedByRules === 1 ? " was" : "s were"} dropped by plain rules.
        {" "}{sentToModel} reached a model: {f.aiCalls} AI call{f.aiCalls === 1 ? "" : "s"}
        {allCached
          ? `, all answered from the cache, so no AI quota was used here${f.tokens ? `. Recording them took about ${compact(f.tokens)} tokens, once` : ""}.`
          : `, about ${compact(f.tokens)} tokens${f.fromCache ? ` (${f.fromCache} answered from the cache)` : ""}.`}
        {f.droppedByAi ? ` The model dropped ${f.droppedByAi} more as noise, and all of them are in the Decision log.` : ""}
        {f.rulesOnlyCalls ? ` ${f.rulesOnlyCalls} step${f.rulesOnlyCalls === 1 ? "" : "s"} used plain rules because no model was available.` : ""}
      </p>
      {f.savedPct !== null && (
        <p className="mt-1 text-stone-700">
          Sending every page whole to a large model would take about {compact(f.naiveTokens)} tokens.
          {f.tokens > 0 ? ` This funnel used ${f.savedPct}% fewer.` : " Nothing was sent to a model in this session."}
          <span className="text-stone-500"> An estimate: one copy of each page, a short prompt, a short answer.</span>
        </p>
      )}
      {fp.estimated > 0 && (
        <p className="mt-1 text-stone-700" data-testid="footprint">
          {allCached ? "Recording these answers once used" : "These calls used"} about {fmtWh(fp.wh)} of electricity (≈ {g} g CO₂e, or a 10 W LED bulb for {Math.max(1, Math.round(ledMinutes(fp.wh)))} min){allCached ? "; replaying them here used practically none" : ""}.
          <span className="text-stone-500"> An order-of-magnitude estimate with the open EcoLogits method, assuming cloud GPUs and a world-average grid.{fp.unknown ? ` ${fp.unknown} call${fp.unknown > 1 ? "s" : ""} on models whose size is not public are not counted.` : ""}</span>
        </p>
      )}
      {fp.onDevice > 0 && (
        <p className="mt-1 text-stone-700" data-testid="on-device-calls">
          {fp.onDevice} answer{fp.onDevice > 1 ? "s" : ""} came from the model built into Chrome, on this computer: no cloud call, no quota, and the page text stayed here.
        </p>
      )}
      {f.byModel.length > 0 && <p className="mt-1 text-xs text-stone-500">Models used: {f.byModel.map((m) => `${m.model} ×${m.calls}`).join(", ")}. No paid credits.</p>}
    </Card>
  );
}
