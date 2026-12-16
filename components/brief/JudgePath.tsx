"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { DEMO_WEEKS } from "@/lib/demoRivals";
import { judgePathProgress, NO_PROGRESS } from "@/lib/judgePath";
import { Card } from "@/components/ui/bits";

/**
 * A self-serve path through the demo workspace, so a reviewer needs no help from the team. Each step ticks itself when the data
 * shows it was done. Shown only in the demo workspace.
 */
export function JudgePath() {
  const db = getDB();
  const { scans, decided, fired, settled, putBack } = useLiveQuery(() => judgePathProgress(db), [], NO_PROGRESS) ?? NO_PROGRESS;
  const steps: { done: boolean; text: React.ReactNode }[] = [
    { done: scans >= 1, text: <>Open <Link className="underline" href="/rivals">Rivals</Link> and press <b>Run weekly scan</b>. Each press plays one simulated week ({Math.min(scans, DEMO_WEEKS)} of {DEMO_WEEKS} played).</> },
    { done: decided >= 1, text: <>Decide on a card: pick why you think the rival did it, and how sure you are. Above 80% it asks you to argue the other side first.</> },
    { done: fired >= 1, text: <>Keep scanning. By scan 5 a <b>tripwire fires</b> and settles the call you made earlier.</> },
    { done: settled >= 3, text: <>After three settled calls the <b>calibration meter</b> shows how sure you were against how often you were right.</> },
    { done: putBack >= 1, text: <>Open the <Link className="underline" href="/log">Decision log</Link> and <b>put back</b> something the filter dropped. Nothing is hidden for good.</> },
  ];
  const n = steps.filter((s) => s.done).length;
  return (
    <details open={n < steps.length} className="mb-4" data-testid="judge-path">
      <summary className="cursor-pointer rounded-lg border border-stone-200 bg-white px-4 py-2 text-sm font-medium">Try it in 3 minutes ({n} of {steps.length} done)</summary>
      <Card className="mt-2 text-sm">
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span aria-label={s.done ? "done" : "not done yet"} className={s.done ? "text-emerald-700" : "text-stone-400"}>{s.done ? "✓" : "○"}</span>
              <span className={s.done ? "text-stone-500" : ""}>{s.text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-stone-500">The rivals here are fictional and the pages are simulated, so this needs no network and uses no AI quota: the models&apos; answers were recorded once. <Link className="underline" href="/settings">Settings</Link> shows which free models are live right now.</p>
      </Card>
    </details>
  );
}
