"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB, setWorkspace } from "@/lib/db";
import { enterDemo } from "@/lib/demo";
import { newId } from "@/lib/ids";
import { saveDecision } from "@/lib/store";
import { weekEnd } from "@/lib/time";
import { evaluateTripwires } from "@/lib/rivals/tripwires";
import { ChangeCard, type CallMeta } from "@/components/rivals/ChangeCard";
import { Badge, Btn, Card, Empty, H1 } from "@/components/ui/bits";
import type { ReplayFixture } from "@/lib/replay/types";
import type { Change, Tripwire } from "@/lib/types";

const FIXTURE = "/replays/ai-coding-2025.json";

export default function Replay() {
  const [fx, setFx] = useState<ReplayFixture | null | "missing">(null);
  const [wi, setWi] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { (async () => { await enterDemo(); setWorkspace("demo"); try { const r = await fetch(FIXTURE); if (!r.ok) throw 0; setFx(await r.json()); } catch { setFx("missing"); } })(); }, []);
  useEffect(() => { if (!playing || !fx || fx === "missing") return; const t = setInterval(() => setWi((i) => { if (i >= fx.weeks.length - 1) { setPlaying(false); return i; } return i + 1; }), 700); return () => clearInterval(t); }, [playing, fx]);
  const db = getDB("demo");
  const decisions = useLiveQuery(() => db.decisions.where("lens").equals("rivals").toArray(), [], []) ?? [];
  const beliefs = useLiveQuery(() => db.beliefs.toArray(), [], []) ?? [];
  const byId = useMemo(() => new Map((fx && fx !== "missing" ? fx.changes : []).map((c) => [c.id, c])), [fx]);

  // Tripwires armed by every surfaced change up to the selected week, evaluated only against changes already delivered (no future peeking).
  const fired = useMemo(() => {
    if (!fx || fx === "missing") return new Map<string, string>();
    const now = weekEnd(fx.weeks[wi].week);
    const delivered = fx.changes.filter((c) => new Date(c.toAt) <= now);
    const armed: Tripwire[] = delivered.filter((c) => c.analysis).flatMap((c) => c.analysis!.hypotheses.flatMap((h) => h.tripwires));
    const out = new Map<string, string>();
    for (const r of fx.rivals) {
      const res = evaluateTripwires(armed.filter((t) => t.rivalId === r.id), delivered.filter((c) => c.rivalId === r.id && c.status !== "rule_rejected"), now, byId);
      for (const f of res.fired) out.set(f.tripwireId, f.changeId);
      for (const e of res.expired) if (!out.has(e)) out.set(e, "expired");
    }
    return out;
  }, [fx, wi, byId]);

  const firedList = useMemo(() => {
    if (!fx || fx === "missing") return [];
    const rows: { id: string; desc: string; at: string; hyp: string; rivalId: string; origin: string }[] = [];
    for (const c of fx.changes) for (const h of c.analysis?.hypotheses ?? []) for (const tw of h.tripwires) {
      const by = fired.get(tw.id);
      if (by && by !== "expired") rows.push({ id: tw.id, desc: tw.description, at: byId.get(by)?.toAt.slice(0, 10) ?? "", hyp: h.label, rivalId: c.rivalId, origin: c.toAt.slice(0, 10) });
    }
    return rows;
  }, [fx, fired, byId]);
  if (fx === null) return <p className="text-sm text-stone-500">Loading…</p>;
  if (fx === "missing") return (
    <div><H1 sub="A year of real, public pricing-page history, replayed week by week.">Replay 2025</H1>
      <Empty>The real-history replay isn't built on this deployment. It is generated from Internet Archive snapshots by <code>npm run replay:fetch</code> then <code>npm run replay:build</code> (see the README). Everything else in Vigie works without it.</Empty>
      <Card className="mt-4 text-sm">
        <p className="font-medium">Want to see the whole loop now?</p>
        <p className="mt-1 text-stone-700">Play the eight-week demo story instead: two <b>fictional</b> rivals, a price rise, a price cut, noise that gets filtered out, and three tripwires that fire. Nothing in it is real company data.</p>
        <Link href="/rivals"><Btn className="mt-2" variant="primary">Open the demo story</Btn></Link>
      </Card></div>
  );
  const week = fx.weeks[wi];
  const wChanges = week.changeIds.map((id) => byId.get(id)!).filter(Boolean);
  const shown = wChanges.filter((c) => c.status === "surfaced" || c.status === "decided");
  const hidden = wChanges.filter((c) => c.status === "rule_rejected" || c.status === "ai_rejected");
  const name = (id: string) => fx.rivals.find((r) => r.id === id)?.name ?? "";
  const doneIds = new Set(decisions.map((d) => d.itemId));
  async function decide(c: Change, choice: "act" | "watch" | "ignore", hid: string, conf: number, custom?: string, meta?: CallMeta) {
    const { gut, ...call } = meta ?? {};
    await saveDecision({ lens: "rivals", itemId: c.id, choice, confidence: hid ? conf : undefined, reason: custom || undefined, ...(gut ? { gut } : {}) });
    if (hid) await db.beliefs.add({ id: newId("bel"), changeId: c.id, hypothesisId: hid, customText: custom, confidence: conf, createdAt: new Date().toISOString(), ...call });
  }
  return (
    <div>
      <H1 sub={fx.disclaimer}>{fx.title}</H1>
      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Btn onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</Btn>
          <input type="range" min={0} max={fx.weeks.length - 1} value={wi} onChange={(e) => setWi(Number(e.target.value))} className="flex-1" />
          <span className="w-44 text-right">{week.week} · from {week.start.slice(0, 10)}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">{fx.bookmarks.map((b) => <button key={b.label} onClick={() => setWi(Math.max(0, fx.weeks.findIndex((w) => w.week === b.week)))} className="rounded border border-stone-300 px-2 py-0.5 hover:bg-stone-100">{b.week}: {b.label}</button>)}</div>
        <p className="mt-2 text-xs text-stone-500">{fx.stats.valid} valid snapshots → {fx.stats.changes} changes → {fx.stats.ruleRejected} dropped by rules → {fx.stats.aiRejected} dropped by AI → {fx.stats.surfaced} shown to you. Models: {fx.models.triage} / {fx.models.analysis}.</p>
      </Card>
      <div className="space-y-3">
        {shown.map((c) => <ChangeCard key={c.id} change={c} rivalName={name(c.rivalId)} decision={doneIds.has(c.id) ? decisions.find((d) => d.itemId === c.id)?.choice : undefined} gut={decisions.find((d) => d.itemId === c.id)?.gut} belief={beliefs.find((b) => b.changeId === c.id)} onDecide={(ch, h, conf, cu, meta) => decide(c, ch, h, conf, cu, meta)} pastCalls={beliefs} hypothesisState={(h) => { const t = h.tripwires.map((x) => fired.get(x.id)).filter(Boolean); return t.some((x) => x && x !== "expired") ? "tripwire FIRED" : t.length === h.tripwires.length ? "expired" : "still open"; }} />)}
        {!shown.length && <Empty>A quiet week: nothing needed you.{hidden.length ? ` ${hidden.length} change${hidden.length > 1 ? "s were" : " was"} filtered out.` : ""}</Empty>}
      </div>
      {firedList.length > 0 && <Card className="mt-4 border-emerald-300"><p className="text-sm font-medium">Tripwires fired so far ({firedList.length})</p>{firedList.map((f) => <p key={f.id} className="mt-1 text-xs text-stone-700">“{f.desc}” fired on {f.at}: this supports <b>{f.hyp}</b> for the {name(f.rivalId)} change of {f.origin}. It does not prove it.</p>)}</Card>}
      {hidden.length > 0 && <Card className="mt-4"><p className="text-sm font-medium">Filtered this week ({hidden.length})</p>{hidden.map((c) => <p key={c.id} className="mt-1 text-xs text-stone-600"><Badge>{c.status === "rule_rejected" ? "rule" : "AI"}</Badge> {name(c.rivalId)}: {c.rejectReason}</p>)}</Card>}
    </div>
  );
}
