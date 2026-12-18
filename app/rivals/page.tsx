"use client";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { activeWorkspace, getDB } from "@/lib/db";
import { newId } from "@/lib/ids";
import { useProfile } from "@/lib/useProfile";
import { runRivalsScan } from "@/lib/run/scan";
import { brier, calibrationBuckets } from "@/lib/rivals/calibration";
import { resolveBeliefs } from "@/lib/rivals/resolve";
import { decideChange, type CallMeta } from "@/lib/rivals/decide";
import { ChangeCard } from "@/components/rivals/ChangeCard";
import { FiredTripwires } from "@/components/rivals/FiredTripwires";
import { ThinkingReport } from "@/components/rivals/ThinkingReport";
import { RivalCard } from "@/components/rivals/RivalCard";
import { buildBattlecard } from "@/lib/rivals/battlecard";
import { Btn, Card, Empty, H1 } from "@/components/ui/bits";
import { CapacityNotice } from "@/components/ai/CapacityNotice";
import { callToast } from "@/components/ui/toast";
import { cleanDomain } from "@/lib/api";
import { restartDemoStory } from "@/lib/demo";
import { DEMO_WEEKS } from "@/lib/demoRivals";
import type { Belief, Snapshot, Source } from "@/lib/types";

interface Found { type: Source["type"]; url: string }
interface Disc { domain: string; found: Found[]; ats: { kind: "greenhouse" | "lever" | "ashby"; slug: string; count: number }[]; skipped: { url: string; reason: string }[] }

export default function Rivals() {
  const profile = useProfile();
  const db = getDB();
  const rivals = useLiveQuery(() => db.rivals.toArray(), [], []) ?? [];
  const sources = useLiveQuery(() => db.sources.toArray(), [], []) ?? [];
  const changes = useLiveQuery(() => db.changes.orderBy("toAt").reverse().toArray(), [], []) ?? [];
  const decisions = useLiveQuery(() => db.decisions.where("lens").equals("rivals").toArray(), [], []) ?? [];
  const beliefs = useLiveQuery(() => db.beliefs.toArray(), [], []) ?? [];
  const tripwires = useLiveQuery(() => db.tripwires.toArray(), [], []) ?? [];
  // The latest reading of each pricing page and job board, for the rival cards.
  const latest = useLiveQuery(async () => {
    const ids = (await db.sources.toArray()).filter((s) => s.type === "pricing" || (s.type === "jobs" && s.ats)).map((s) => s.id);
    const m = new Map<string, Snapshot>();
    for (const s of ids.length ? await db.snapshots.where("sourceId").anyOf(ids).toArray() : []) {
      const cur = m.get(s.sourceId);
      if (s.valid && (!cur || cur.fetchedAt < s.fetchedAt)) m.set(s.sourceId, s);
    }
    return m;
  }, [], new Map<string, Snapshot>()) ?? new Map<string, Snapshot>();
  const ws = useSyncExternalStore(() => () => {}, activeWorkspace, () => "live" as const);
  const scansDone = useLiveQuery(() => db.snapshots.where("sourceId").equals("src_demo_bl_pricing").count(), [], 0) ?? 0;
  const [domain, setDomain] = useState("");
  const [disc, setDisc] = useState<Disc | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  if (profile === undefined) return null;
  if (!profile) return <><h1 className="sr-only">Rivals</h1><Empty>Set up your startup first: paste your website and Vigie fills it in. <Link className="underline" href="/start">Scan your market</Link></Empty></>;

  async function discover() {
    const d = cleanDomain(domain);
    if (!d) return setMsg("That doesn't look like a domain. Try cursor.com");
    setBusy("Looking for pricing, changelog and careers pages…"); setMsg(""); setDisc(null);
    try {
      const j = await (await fetch("/api/discover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: d }) })).json();
      if (!j.ok) setMsg(`Couldn't read ${d}: ${j.error ?? "unknown error"}`);
      else { setDisc(j); setPick(new Set([...j.found.map((f: Found) => f.url), ...j.ats.map((a: { kind: string; slug: string }) => `ats:${a.kind}:${a.slug}`)])); }
    } catch { setMsg("Network error while looking for pages."); }
    setBusy("");
  }
  async function addRival() {
    if (!disc) return;
    const id = newId("rv");
    await db.rivals.add({ id, name: disc.domain.replace(/^www\./, "").split(".")[0].replace(/^./, (c) => c.toUpperCase()), domain: disc.domain });
    for (const f of disc.found) if (pick.has(f.url)) await db.sources.add({ id: newId("src"), rivalId: id, type: f.type, url: f.url, engine: "builtin", enabled: true, status: "ok" });
    for (const a of disc.ats) if (pick.has(`ats:${a.kind}:${a.slug}`)) await db.sources.add({ id: newId("src"), rivalId: id, type: "jobs", url: `https://${disc.domain}/careers`, engine: "builtin", ats: { kind: a.kind, slug: a.slug }, enabled: true, status: "ok" });
    setDisc(null); setDomain("");
    setMsg("Added. Run the scan: what its changelog dates in the last 30 days shows up now, and price changes from the next scan on.");
  }
  async function scan() {
    setBusy("Scanning…"); setMsg("");
    try { const r = await runRivalsScan((p) => setBusy(`${p.step}${p.detail ? " · " + p.detail : ""}`)); setMsg(`Done. Read ${r.counters.read} pages, ${r.counters.needYou} need you.`); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Scan failed"); }
    setBusy("");
  }
  const decide = (changeId: string, choice: "act" | "watch" | "ignore", hid: string, conf: number, custom?: string, meta?: CallMeta) => { void decideChange(db, changeId, choice, hid, conf, custom, meta).then(() => callToast(choice, conf, meta?.gut)); };
  // settle calls whose competing explanation has since been backed by a fired tripwire
  async function resolveAll() { await resolveBeliefs(db); }
  const nameOf = (id: string) => rivals.find((r) => r.id === id)?.name ?? "Rival";
  const open = changes.filter((c) => c.status === "surfaced" || c.status === "overturned");
  const done = changes.filter((c) => c.status === "decided");
  const b = brier(beliefs as Belief[]);
  return (
    <div>
      <H1 sub="Add the products you compete with. Vigie reads their public pages once a week and tells you which changes matter, with proof.">Rivals</H1>
      <CapacityNotice cachedStory={ws === "demo"} />
      {ws === "demo" && (
        <Card className="mb-4 border-brass-bright/25 bg-brass-soft/60 text-sm" data-testid="demo-story">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-medium">Demo story: two fictional rivals, eight simulated weeks</p>
            <span className="font-mono text-[11px] text-ink-soft">{Math.min(scansDone, DEMO_WEEKS)} of {DEMO_WEEKS} played</span>
            <Btn variant="ghost" className="ml-auto" disabled={!!busy} onClick={async () => { await restartDemoStory(); setMsg("Story restarted at week 0."); }}>Restart the story</Btn>
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden>{Array.from({ length: DEMO_WEEKS }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < scansDone ? "bg-brass-bright" : "bg-ink/[0.1]"}`} />)}</div>
          <details className="mt-3 text-ink-soft">
            <summary className="cursor-pointer hover:text-ink">How the story goes</summary>
            <p className="mt-2 leading-relaxed">Each scan moves their pages one week forward. The pages are simulated and offline, and the AI answers for this story are cached, so it spends none of the free AI quota and behaves the same every time. Scan 3 surfaces a price rise and arms tripwires for the competing explanations; scan 5 surfaces a new plan that fires the tripwires the price rise armed. Scans 7 and 8 fire more, which settle your other calls and bring up your calibration. Decide on each card as it appears.</p>
          </details>
        </Card>
      )}
      <Card className="mb-4">
        <div className="flex flex-wrap gap-2">
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="rival domain, e.g. cursor.com" className="flex-1 rounded border border-stone-300 px-2 py-1.5 text-sm" />
          <Btn onClick={discover} disabled={!!busy}>Find pages</Btn>
          <Btn variant="primary" onClick={scan} disabled={!!busy || !sources.length}>{ws === "demo" && scansDone > 0 ? `Run weekly scan (week ${Math.min(scansDone + 1, DEMO_WEEKS)})` : "Run weekly scan"}</Btn>
        </div>
        {busy && <p className="mt-2 text-xs text-stone-600">{busy}</p>}
        {msg && <p className="mt-2 text-xs text-stone-700">{msg}</p>}
        {disc && (
          <div className="mt-3 space-y-1 text-sm">
            <p className="font-medium">Found on {disc.domain}:</p>
            {disc.found.map((f) => <label key={f.url} className="flex gap-2"><input type="checkbox" checked={pick.has(f.url)} onChange={() => setPick((s) => { const n = new Set(s); if (n.has(f.url)) n.delete(f.url); else n.add(f.url); return n; })} />{f.type}: <span className="text-stone-600">{f.url}</span></label>)}
            {disc.ats.map((a) => { const k = `ats:${a.kind}:${a.slug}`; return <label key={k} className="flex gap-2"><input type="checkbox" checked={pick.has(k)} onChange={() => setPick((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} />jobs via {a.kind} ({a.count} open roles)</label>; })}
            {!disc.found.length && !disc.ats.length && <p className="text-stone-600">No readable pages. Some sites need a real browser, which Vigie doesn't use.</p>}
            {disc.skipped.length > 0 && <p className="text-xs text-stone-500">Skipped: {disc.skipped.map((s) => `${s.url.replace(/^https?:\/\//, "")} (${s.reason})`).join(", ")}</p>}
            <Btn variant="primary" onClick={addRival} disabled={!pick.size}>Track these</Btn>
          </div>
        )}
      </Card>
      {rivals.length > 0 && (
        <section aria-label="Your rivals" className="mb-8">
          <h2 className="mb-3 font-medium">Your rivals</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {rivals.map((r) => <RivalCard key={r.id} b={buildBattlecard({ rival: r, sources, latest, changes, decisions, beliefs: beliefs as Belief[], tripwires })} />)}
          </div>
        </section>
      )}
      <FiredTripwires />
      <div className="mb-2 flex items-center gap-3"><h2 className="font-medium">Needs you ({open.length})</h2><Btn variant="ghost" onClick={resolveAll}>Update outcomes</Btn></div>
      <div className="space-y-3">
        {open.map((c) => <ChangeCard key={c.id} change={c} rivalName={nameOf(c.rivalId)} onDecide={(ch, hid, conf, custom, meta) => decide(c.id, ch, hid, conf, custom, meta)} pastCalls={beliefs} />)}
        {!open.length && <Empty>{rivals.length ? "Nothing needs you right now. Run the weekly scan, or check the Decision log for what was filtered." : "Add a rival to begin. Want to see it work first? Switch to the demo workspace (top right)."}</Empty>}
      </div>
      {done.length > 0 && <>
        <h2 className="mb-2 mt-6 font-medium">Decided</h2>
        <div className="space-y-3">{done.map((c) => <ChangeCard key={c.id} change={c} rivalName={nameOf(c.rivalId)} decision={decisions.find((d) => d.itemId === c.id)?.choice} gut={decisions.find((d) => d.itemId === c.id)?.gut} belief={beliefs.find((x) => x.changeId === c.id)} hypothesisState={(h) => { const t = tripwires.filter((x) => x.hypothesisId === h.id); return t.some((x) => x.status === "fired") ? "tripwire fired" : t.every((x) => x.status === "expired") ? "expired" : "still open"; }} />)}</div>
      </>}
      <Card className="mt-6">
        <h2 className="font-medium">Your calibration</h2>
        {b ? <p className="mt-1 text-sm">Brier score {b.score} over {b.n} resolved calls (0 is perfect, 0.25 is a coin flip).</p> : <p className="mt-1 text-sm text-stone-600">Not enough settled calls yet ({(beliefs as Belief[]).filter((x) => x.outcome != null).length} of 3). A call is settled when a tripwire fires and shows which explanation was backed.</p>}
        <p className="mt-1 text-xs text-stone-500">{calibrationBuckets(beliefs as Belief[]).map((x) => `${x.label}: ${x.hitRate == null ? "–" : Math.round(x.hitRate * 100) + "%"} (n=${x.n})`).join(" · ")}</p>
      </Card>
      <ThinkingReport />
    </div>
  );
}
