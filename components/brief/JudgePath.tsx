"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { DEMO_WEEKS } from "@/lib/demoRivals";
import { judgePathProgress, NO_PROGRESS } from "@/lib/judgePath";
import { Card } from "@/components/ui/bits";

/**
 * A self-serve path through the demo workspace, so a reviewer needs no help from the team. Each step ticks itself when the data
 * shows it was done. Only the next step is spelled out; the full list folds away. Shown only in the demo workspace.
 */
export function JudgePath() {
  const db = getDB();
  const { scans, decided, fired, settled, putBack } = useLiveQuery(() => judgePathProgress(db), [], NO_PROGRESS) ?? NO_PROGRESS;
  const steps: { done: boolean; text: React.ReactNode }[] = [
    { done: scans >= 1, text: <>Press <b>Play week</b> above. Each press plays one simulated week ({Math.min(scans, DEMO_WEEKS)} of {DEMO_WEEKS} played).</> },
    { done: decided >= 1, text: <>Decide on a card: make your <b>gut call</b> first (the AI&apos;s read stays hidden until you do), then pick why you think the rival did it, and how sure you are. Above 80% it asks you to argue the other side first.</> },
    { done: fired >= 1, text: <>Keep playing. By week 5 a <b>tripwire fires</b> and settles the call you made earlier.</> },
    { done: settled >= 3, text: <>After three settled calls the <b>calibration meter</b> on <Link className="underline underline-offset-4" href="/rivals">Rivals</Link> shows how sure you were against how often you were right.</> },
    { done: putBack >= 1, text: <>Open the <Link className="underline underline-offset-4" href="/log">Decision log</Link> and <b>put back</b> something the filter dropped. Nothing is hidden for good.</> },
  ];
  const n = steps.filter((s) => s.done).length;
  const cur = steps.findIndex((s) => !s.done);
  return (
    <Card className="mb-6 p-4 sm:p-5" data-testid="judge-path">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-[14px] font-medium text-ink">Try it in 3 minutes</p>
        <span className="font-mono text-[11px] text-ink-soft">{n} of {steps.length} done</span>
        <div className="ml-auto flex gap-1" aria-hidden>
          {steps.map((s, i) => <span key={i} className={`h-1.5 w-7 rounded-full transition-colors duration-500 ${s.done ? "bg-kelp" : i === cur ? "bg-brass-bright" : "bg-ink/[0.12]"}`} />)}
        </div>
      </div>
      {cur >= 0
        ? <p className="mt-3 text-[14px] leading-relaxed text-ink"><span className="mr-2 rounded-full bg-brass-soft px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-brass">Next</span>{steps[cur].text}</p>
        : <p className="mt-3 text-[14px] text-ink">All five done. That is the whole loop: the AI reads, you decide, the tripwires keep score.</p>}
      <details className="mt-3 text-[13px]">
        <summary className="cursor-pointer text-ink-soft hover:text-ink">See all five steps</summary>
        <ol className="mt-3 space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span aria-label={s.done ? "done" : "not done yet"} className={s.done ? "text-kelp" : "text-ink-soft"}>{s.done ? "✓" : "○"}</span>
              <span className={s.done ? "text-ink-soft" : "text-ink"}>{s.text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-ink-soft">Want to test the guardrails instead? <Link className="underline underline-offset-4" href="/proof">Try to fool Vigie</Link> in the storm drill.</p>
        <p className="mt-2 text-xs text-ink-soft">The rivals here are fictional and the pages are simulated, so this needs no network and uses no AI quota: the models&apos; answers were recorded once. <Link className="underline underline-offset-4" href="/settings">Settings</Link> shows which free models are live right now.</p>
      </details>
    </Card>
  );
}
