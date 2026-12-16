"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { activeWorkspace, getDB } from "@/lib/db";
import { enterDemo } from "@/lib/demo";
import { useProfile } from "@/lib/useProfile";
import { useOpportunities, decideOpportunity } from "@/lib/opportunities/useOpps";
import { OppCard } from "@/components/opportunities/OppCard";
import { FiredTripwires } from "@/components/rivals/FiredTripwires";
import { FrugalityCard } from "@/components/ai/FrugalityCard";
import { ThinkingReport } from "@/components/rivals/ThinkingReport";
import { JudgePath } from "@/components/brief/JudgePath";
import { TimeSavedCard } from "@/components/brief/TimeSavedCard";
import { Btn, Card, H1 } from "@/components/ui/bits";
import { buildBriefMarkdown } from "@/lib/brief/markdown";

export default function Home() {
  const profile = useProfile();
  const db = getDB();
  const opps = useOpportunities(profile);
  const changes = useLiveQuery(() => db.changes.where("status").anyOf("surfaced", "overturned").toArray(), [], []) ?? [];
  const rivals = useLiveQuery(() => db.rivals.toArray(), [], []) ?? [];
  const rej = useLiveQuery(() => db.rejections.filter((r) => !r.overturned).count(), [], 0) ?? 0;
  if (profile === undefined) return null;
  if (!profile) return (
    <div className="max-w-2xl">
      <H1 sub="Every week, in a few minutes: what your rivals changed, which events are worth your hours, and which companies fit. It shows what it dropped. You make the calls.">Vigie, the founder's weekly market scan</H1>
      <Card className="space-y-3">
        <p className="text-sm">Want to see it work first? The demo workspace is a fictional founder and two fictional rivals, played over eight simulated weeks. It needs no keys and uses no AI quota.</p>
        <div className="flex gap-2"><Btn variant="primary" onClick={async () => { await enterDemo(); window.location.href = "/"; }}>Open the demo</Btn><Link href="/onboarding"><Btn>Set up my startup</Btn></Link></div>
      </Card>
    </div>
  );
  const goItems = (opps.ranked ?? []).filter((o) => opps.decided.get(o.id) === "go");
  const exportMd = () => {
    const md = buildBriefMarkdown({ profile, changes, rivalName: (id) => rivals.find((r) => r.id === id)?.name ?? "Rival", opps: opps.needsYou, goItems, filtered: rej });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = `vigie-brief-${new Date().toISOString().slice(0, 10)}.md`; a.click();
  };
  return (
    <div>
      <H1 sub={`${profile.startupName}. Your brief: only what needs a decision. ${rej} ${rej === 1 ? "thing was" : "things were"} filtered out (see the Decision log).`}>This week</H1>
      {activeWorkspace() === "demo" && <JudgePath />}
      <FiredTripwires limit={2} />
      <div className="mb-3 flex items-center"><h2 className="font-medium">Rivals ({changes.length})</h2><Link href="/rivals" className="ml-auto text-sm underline">Open</Link></div>
      {changes.slice(0, 3).map((c) => <Card key={c.id} className="mb-2 text-sm"><b>{rivals.find((r) => r.id === c.rivalId)?.name}</b>: {c.analysis?.summary ?? "changed"}</Card>)}
      {!changes.length && <Card className="mb-2 text-sm text-stone-600">Nothing from rivals needs you. {rivals.length ? "" : <>Add one in <Link className="underline" href="/rivals">Rivals</Link>, or try the demo workspace (top right).</>}</Card>}
      <div className="mb-3 mt-6 flex items-center"><h2 className="font-medium">Opportunities ({opps.needsYou.length})</h2><Link href="/opportunities" className="ml-auto text-sm underline">See all</Link></div>
      {opps.loading && <p className="text-sm text-stone-500">Looking for events…</p>}
      <div className="space-y-3">{opps.needsYou.map((o) => <OppCard key={o.id} o={o} goItems={goItems} budget={profile.monthlyEventHours} onDecide={(c, r) => decideOpportunity(o, c, r)} />)}</div>
      <div className="mb-3 mt-6 flex items-center"><h2 className="font-medium">Customers</h2><Link href="/customers" className="ml-auto text-sm underline">Open</Link></div>
      <Card className="text-sm text-stone-600">Companies hiring now that match your ideal customer are on the Customers page.</Card>
      <TimeSavedCard profile={profile} demo={activeWorkspace() === "demo"} />
      <ThinkingReport compact />
      <FrugalityCard />
      <Btn className="mt-6" onClick={exportMd}>Export this brief (Markdown)</Btn>
    </div>
  );
}
