"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/useProfile";
import { useOpportunities, decideOpportunity } from "@/lib/opportunities/useOpps";
import { OppCard } from "@/components/opportunities/OppCard";
import { Empty, H1, Btn } from "@/components/ui/bits";
import { buildIcs } from "@/lib/opportunities/ics";
import type { OppKind } from "@/lib/types";

const KINDS: (OppKind | "all")[] = ["all", "pitch_competition", "demo_day", "accelerator", "grant", "conference", "meetup", "hackathon", "competition"];

export default function Opportunities() {
  const profile = useProfile();
  const { ranked, decided, warnings, loading, error } = useOpportunities(profile);
  const [kind, setKind] = useState<OppKind | "all">("all");
  const [q, setQ] = useState("");
  const [showDecided, setShowDecided] = useState(false);
  const [limit, setLimit] = useState(12);
  const list = useMemo(() => (ranked ?? []).filter((o) => (kind === "all" || o.kind === kind) && (!q || (o.title + " " + (o.organizer ?? "")).toLowerCase().includes(q.toLowerCase())) && (showDecided || !decided.has(o.id))), [ranked, kind, q, showDecided, decided]);
  if (profile === undefined) return null;
  if (!profile) return <><h1 className="sr-only">Events</h1><Empty>Set up your startup first: paste your website and Vigie fills it in. <Link className="underline" href="/start">Scan your market</Link></Empty></>;
  const goItems = (ranked ?? []).filter((o) => decided.get(o.id) === "go");
  const downloadIcs = () => { const blob = new Blob([buildIcs(goItems)], { type: "text/calendar" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "vigie-opportunities.ics"; a.click(); };
  return (
    <div>
      <H1 sub={`Ranked for ${profile.startupName}: distance from ${profile.home.city}, fit, value, urgency, and your ${profile.monthlyEventHours} h/month budget.`}>Opportunities</H1>
      {warnings.map((w) => <p key={w.connector} className="mb-2 rounded bg-amber-50 p-2 text-xs text-amber-900">{w.connector} is unavailable right now ({w.message}). {w.cachedAt ? `Showing saved data from ${w.cachedAt.slice(0, 10)}.` : "Nothing saved to show."}</p>)}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select aria-label="Filter by kind" value={kind} onChange={(e) => setKind(e.target.value as OppKind | "all")} className="rounded border border-stone-300 px-2 py-1 text-sm">{KINDS.map((k) => <option key={k} value={k}>{k === "all" ? "All kinds" : k.replace("_", " ")}</option>)}</select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="rounded border border-stone-300 px-2 py-1 text-sm" />
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={showDecided} onChange={(e) => setShowDecided(e.target.checked)} />Show decided</label>
        {goItems.length > 0 && <Btn className="ml-auto" onClick={downloadIcs}>Add {goItems.length} to calendar (.ics)</Btn>}
      </div>
      {loading && <p className="text-sm text-stone-500">Looking at Devpost, Devfolio, Unstop and Luma…</p>}
      {error && <p className="text-sm text-red-700">Couldn't load opportunities: {error}</p>}
      <div className="space-y-3">
        {list.slice(0, limit).map((o) => <OppCard key={o.id} o={o} goItems={goItems} budget={profile.monthlyEventHours} state={decided.get(o.id)} onDecide={(c, r) => decideOpportunity(o, c, r)} />)}
      </div>
      {list.length > limit && <Btn className="mt-4" onClick={() => setLimit(limit + 24)}>Show more ({list.length - limit} left)</Btn>}
      {ranked && !list.length && <Empty>Nothing matches. Clear the filters.</Empty>}
    </div>
  );
}
