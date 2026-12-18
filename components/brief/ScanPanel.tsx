"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { activeWorkspace, getDB } from "@/lib/db";
import { runRivalsScan } from "@/lib/run/scan";
import { restartDemoStory } from "@/lib/demo";
import { DEMO_WEEKS } from "@/lib/demoRivals";
import { toast } from "@/components/ui/toast";

/** What the next simulated week brings, in the words of the demo story (scan 3: a price rise; scan 5: a new plan fires the tripwires; 7 and 8: more). */
function nextWeekHint(next: number): string {
  if (next <= 2) return "Each press plays one simulated week. Week 3 brings a price rise.";
  if (next === 3) return "This week a rival raises its prices. You make the call.";
  if (next === 4) return "Week 5 tests the call you made on the price rise.";
  if (next === 5) return "This week a new plan fires the tripwires your call armed.";
  if (next === 6) return "Weeks 7 and 8 settle your other calls.";
  return "This week more tripwires fire and settle your calls.";
}

/** The one big button of the week. It runs the same scan as the Rivals page, from the Brief, with progress you can watch. */
export function ScanPanel() {
  const db = getDB();
  const ws = useSyncExternalStore(() => () => {}, activeWorkspace, () => "live" as const);
  const demo = ws === "demo";
  const rivals = useLiveQuery(() => db.rivals.count(), [], 0) ?? 0;
  const sources = useLiveQuery(() => db.sources.count(), [], 0) ?? 0;
  const played = useLiveQuery(() => db.snapshots.where("sourceId").equals("src_demo_bl_pricing").count(), [], 0) ?? 0;
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const week = Math.min(played, DEMO_WEEKS);
  const finished = demo && played >= DEMO_WEEKS;

  async function run() {
    if (finished) { await restartDemoStory(); setMsg("Story restarted at week 0."); return; }
    setBusy("Starting…"); setMsg("");
    try {
      const r = await runRivalsScan((p) => setBusy(`${p.step}${p.detail ? " · " + p.detail : ""}`));
      const need = r.counters.needYou;
      const done = `Read ${r.counters.read} pages. ${need === 0 ? "Nothing new needs you." : `${need} new ${need === 1 ? "card needs" : "cards need"} you, below.`}`;
      setMsg(done);
      toast(demo ? `Week ${Math.min(played + 1, DEMO_WEEKS)} scanned. ${need === 0 ? "Nothing new needs you." : `${need} new ${need === 1 ? "card" : "cards"} to decide.`}` : done);
    } catch (e) { setMsg(e instanceof Error ? e.message : "The scan failed. Try again in a minute."); }
    setBusy("");
  }

  const label = demo ? (finished ? "Restart the story" : `Play week ${played + 1} of ${DEMO_WEEKS}`) : "Run this week's scan";
  const canRun = demo || sources > 0;
  return (
    <section aria-label="Weekly scan" className="relative mb-6 overflow-hidden rounded-[22px] border border-ink/[0.09] bg-[linear-gradient(135deg,#141a20_0%,#0e1318_55%,#15120c_100%)] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_30px_60px_-36px_rgba(0,0,0,0.9)] sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(242,165,65,0.16),transparent_65%)]" />
      <div className="relative flex items-start gap-5">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-soft">{demo ? "Demo story · two fictional rivals" : "Weekly scan"}</p>
          <h2 className="font-display mt-2 text-[1.9rem] leading-[1.05] text-ink sm:text-[2.2rem]">
            {demo ? (finished ? "All eight weeks played." : `Week ${week} of ${DEMO_WEEKS}`) : rivals ? `Watching ${rivals} ${rivals === 1 ? "rival" : "rivals"}` : "Nothing to watch yet"}
          </h2>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-soft">
            {demo ? (finished ? "Your calibration is on the Rivals page. Restart to play it again." : nextWeekHint(played + 1))
              : sources ? `${sources} public ${sources === 1 ? "page" : "pages"}, read once a week. Only what changed reaches the AI.` : "Paste a rival's website: Vigie finds its pricing, changelog and careers pages and shows what it shipped in the last 30 days."}
          </p>
          {demo && (
            <div className="mt-4 flex gap-1.5" role="img" aria-label={`${week} of ${DEMO_WEEKS} weeks played`}>
              {Array.from({ length: DEMO_WEEKS }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < week ? "bg-brass-bright" : i === week && !finished ? "bg-brass-bright/35" : "bg-ink/[0.1]"}`} />
              ))}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {canRun ? (
              <button onClick={run} disabled={!!busy} className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-lamp pl-6 pr-5 text-[15px] font-semibold text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_14px_32px_-14px_rgba(242,165,65,0.75)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-lamp-2 active:translate-y-0 disabled:cursor-wait disabled:opacity-80">
                {busy ? "Scanning…" : label}
                {!busy && <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>}
              </button>
            ) : (
              <Link href="/start" className="inline-flex h-12 items-center rounded-full bg-lamp px-6 text-[15px] font-semibold text-night">Add your rivals</Link>
            )}
            {demo && !finished && played > 0 && !busy && (
              <button onClick={async () => { await restartDemoStory(); setMsg("Story restarted at week 0."); }} className="text-[13px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">Restart</button>
            )}
            {demo && !busy && <Link href="/start" className="text-[13px] text-ink-soft underline underline-offset-4 hover:text-ink">These pages are simulated. Scan your real rivals instead</Link>}
          </div>
          <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[13px] text-ink-soft">
            {busy ? <span className="inline-flex items-center gap-2"><span className="scan-bar inline-block h-1 w-16 overflow-hidden rounded-full bg-ink/10" />{busy}</span> : msg}
          </p>
        </div>
        <Radar active={!!busy} />
      </div>
    </section>
  );
}

/** A small lookout radar: it idles slowly and sweeps fast while a scan runs. */
function Radar({ active }: { active: boolean }) {
  return (
    <div aria-hidden className="relative hidden h-28 w-28 shrink-0 sm:block">
      <div className="absolute inset-0 rounded-full border border-ink/[0.12] bg-[radial-gradient(circle,rgba(242,165,65,0.06),transparent_70%)]" />
      <div className="absolute inset-[22%] rounded-full border border-ink/[0.08]" />
      <div className="absolute inset-[44%] rounded-full border border-ink/[0.08]" />
      <div className="absolute inset-x-1/2 inset-y-0 w-px bg-ink/[0.06]" /><div className="absolute inset-y-1/2 inset-x-0 h-px bg-ink/[0.06]" />
      <div className={`radar-sweep absolute inset-0 rounded-full ${active ? "radar-fast" : ""}`} />
      <span className="absolute left-[64%] top-[30%] h-1.5 w-1.5 rounded-full bg-[#e2603e] shadow-[0_0_8px_#e2603e]" />
      <span className="absolute left-[24%] top-[58%] h-1.5 w-1.5 rounded-full bg-[#5a92dc] shadow-[0_0_8px_#5a92dc]" />
      <span className="absolute left-[70%] top-[70%] h-1.5 w-1.5 rounded-full bg-[#3fae7a] shadow-[0_0_8px_#3fae7a]" />
    </div>
  );
}
