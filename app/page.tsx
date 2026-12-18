"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { activeWorkspace, getDB } from "@/lib/db";
import { useProfile } from "@/lib/useProfile";
import { useOpportunities, decideOpportunity } from "@/lib/opportunities/useOpps";
import { decideChange } from "@/lib/rivals/decide";
import { OppCard } from "@/components/opportunities/OppCard";
import { ChangeCard } from "@/components/rivals/ChangeCard";
import { FiredTripwires } from "@/components/rivals/FiredTripwires";
import { FrugalityCard } from "@/components/ai/FrugalityCard";
import { ThinkingReport } from "@/components/rivals/ThinkingReport";
import { JudgePath } from "@/components/brief/JudgePath";
import { ScanPanel } from "@/components/brief/ScanPanel";
import { TimeSavedCard } from "@/components/brief/TimeSavedCard";
import { MarketToday } from "@/components/brief/MarketToday";
import { Btn, Empty, H1 } from "@/components/ui/bits";
import { callToast } from "@/components/ui/toast";
import { Landing } from "@/components/landing/Landing";
import { buildBriefMarkdown } from "@/lib/brief/markdown";

/** The Brief: one button to run the week, then everything that needs a decision, decided right here. */
export default function Home() {
  const profile = useProfile();
  const db = getDB();
  const opps = useOpportunities(profile);
  const changes = useLiveQuery(() => db.changes.where("status").anyOf("surfaced", "overturned").toArray(), [], []) ?? [];
  const rivals = useLiveQuery(() => db.rivals.toArray(), [], []) ?? [];
  const beliefs = useLiveQuery(() => db.beliefs.toArray(), [], []) ?? [];
  const rej = useLiveQuery(() => db.rejections.filter((r) => !r.overturned).count(), [], 0) ?? 0;
  const lastRun = useLiveQuery(() => db.runs.orderBy("startedAt").last(), [], undefined);
  // Set by the start page after a founder's first scan ("?first=23": seconds it took). Read after mount: on a client-side
  // navigation the address bar changes only after the new page has rendered once.
  const [first, setFirst] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only final after the router's commit
    setFirst(new URLSearchParams(window.location.search).get("first"));
  }, []);
  if (profile === undefined) return null;
  if (!profile) return <Landing />;
  const demo = activeWorkspace() === "demo";
  const goItems = (opps.ranked ?? []).filter((o) => opps.decided.get(o.id) === "go");
  const exportMd = () => {
    const md = buildBriefMarkdown({ profile, changes, rivalName: (id) => rivals.find((r) => r.id === id)?.name ?? "Rival", opps: opps.needsYou, goItems, filtered: rej });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = `vigie-brief-${new Date().toISOString().slice(0, 10)}.md`; a.click();
  };
  const nameOf = (id: string) => rivals.find((r) => r.id === id)?.name ?? "Rival";
  const shownOpps = opps.needsYou.slice(0, 3);
  const need = changes.length + opps.needsYou.length;
  return (
    <div>
      <H1 sub={`${profile.startupName}. Only what needs a decision reaches this page.`}>This week</H1>
      {/* The week in three numbers: what needs a call, how much was read for it, and what was dropped (each with its reason). */}
      <div className="-mt-2 mb-6 grid grid-cols-3 gap-2 sm:gap-3" data-testid="brief-stats">
        {([
          [String(need), need === 1 ? "needs your call" : "need your call", "#needs-you"],
          [String((lastRun?.counters.read ?? 0) + (opps.ranked?.length ?? 0)), lastRun ? "pages and events read" : "read so far", undefined],
          [String(rej), "filtered out, with reasons", "/log"],
        ] as const).map(([n, label, href]) => {
          const body = <><span className="block font-display text-[2rem] leading-none text-ink tabular-nums sm:text-[2.4rem]">{n}</span><span className="mt-1.5 block text-[12.5px] leading-snug text-ink-soft">{label}</span></>;
          return href
            ? <Link key={label} href={href} className="rounded-2xl border border-ink/[0.08] px-4 py-3.5 transition-colors hover:border-ink/20">{body}</Link>
            : <p key={label} className="rounded-2xl border border-ink/[0.08] px-4 py-3.5">{body}</p>;
        })}
      </div>
      {/* The demo plays its weeks from here. A founder's own market opens on results; the weekly scan sits below the calls. */}
      {demo ? <ScanPanel /> : <MarketToday profile={profile} ranked={opps.ranked} first={first} />}
      {demo && <JudgePath />}
      <FiredTripwires limit={2} />

      <div id="needs-you" className="mb-4 mt-10 flex scroll-mt-20 items-center gap-3">
        <h2 className="font-display text-[1.75rem] leading-none text-ink">Needs you</h2>
        <span className="rounded-full bg-ink/[0.08] px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-ink" aria-label={`${need} items`}>{need}</span>
      </div>
      {need === 0 && !opps.loading && (
        <Empty>Nothing needs you right now. {demo ? "Play the next week above." : rivals.length ? "Run the scan above, or open the Decision log to see what was filtered." : <>Add a rival on <Link className="underline underline-offset-4" href="/rivals">Rivals</Link>, or try the demo workspace (top right).</>}</Empty>
      )}
      <div className="space-y-3">
        {changes.map((c) => (
          <ChangeCard key={c.id} change={c} rivalName={nameOf(c.rivalId)} pastCalls={beliefs}
            onDecide={(ch, hid, conf, custom, meta) => { void decideChange(db, c.id, ch, hid, conf, custom, meta).then(() => callToast(ch, conf, meta?.gut)); }} />
        ))}
        {opps.loading && <p className="text-sm text-ink-soft">Looking for events…</p>}
        {shownOpps.map((o) => (
          <OppCard key={o.id} o={o} goItems={goItems} budget={profile.monthlyEventHours}
            onDecide={(c, r) => decideOpportunity(o, c, r)} />
        ))}
      </div>
      {opps.needsYou.length > shownOpps.length && (
        <Link href="/opportunities" className="mt-3 inline-flex items-center gap-1.5 text-[14px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">See all {opps.needsYou.length} events <span aria-hidden>→</span></Link>
      )}

      {!demo && <div className="mt-10"><ScanPanel /></div>}

      {demo && <Link href="/customers" className="group mt-8 flex items-center gap-4 rounded-2xl border border-ink/[0.08] bg-white p-5 transition-colors hover:border-ink/20">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-harbor-soft text-harbor">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="9.5" cy="9" r="3.2" /><path d="M3.8 19.2c.7-3 2.9-4.7 5.7-4.7s5 1.7 5.7 4.7M15.8 6a3 3 0 0 1 0 5.8M17.6 14.6c1.5.6 2.5 2.1 2.8 4.3" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-ink">Customers</span>
          <span className="block text-[13.5px] leading-snug text-ink-soft">Companies hiring right now whose posts match your ideal customer, each with the matching sentence.</span>
        </span>
        <span aria-hidden className="text-ink-soft transition-transform group-hover:translate-x-0.5">→</span>
      </Link>}

      <TimeSavedCard profile={profile} demo={demo} />
      <ThinkingReport compact />
      <FrugalityCard />
      <Btn className="mt-6" onClick={exportMd}>Export this brief (Markdown)</Btn>
    </div>
  );
}
