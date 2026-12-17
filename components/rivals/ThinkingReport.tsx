"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { thinkingReport } from "@/lib/rivals/thinking";
import { scoreboard, scoreboardLine } from "@/lib/rivals/scoreboard";
import { Card } from "@/components/ui/bits";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

/**
 * "How you used the AI": the founder's own reliance pattern, so the tool can be judged on whether it makes them think more.
 * Everything comes from decisions stored in this browser; nothing is sent anywhere.
 */
export function ThinkingReport({ compact = false }: { compact?: boolean }) {
  const db = getDB();
  const beliefs = useLiveQuery(() => db.beliefs.toArray(), [], []) ?? [];
  const rejections = useLiveQuery(() => db.rejections.toArray(), [], []) ?? [];
  const decisions = useLiveQuery(() => db.decisions.where("lens").equals("rivals").toArray(), [], []) ?? [];
  const changes = useLiveQuery(() => db.changes.toArray(), [], []) ?? [];
  const fired = useLiveQuery(() => db.tripwires.where("status").equals("fired").toArray(), [], []) ?? [];
  const r = thinkingReport(beliefs, rejections, decisions);
  const sb = scoreboard(beliefs, changes, fired);
  if (!r.calls && !r.gut) return null;
  const rows: [string, string][] = [
    ["Calls you made", `${r.calls}`],
    ["Gut call before the AI's read", r.rivalDecisions ? `${r.gut} of ${r.rivalDecisions}${r.gut ? `, changed after reading ${r.gutChanged}` : ""}` : "–"],
    ["Your own explanation, not the AI's", `${r.ownTake} (${pct(r.ownTake, r.calls)})`],
    ["Picked the AI's own first explanation", r.rankedCalls ? `${r.agreedWithFirst} of ${r.rankedCalls} (${pct(r.agreedWithFirst, r.rankedCalls)})` : "–"],
    ["Confidence checks at 80%+", r.challenged ? `${r.challenged}, lowered ${r.lowered}` : "none yet"],
    ["Settled by a tripwire", r.settled ? `${r.settled}, held up ${r.held}${r.brier != null ? ` · Brier ${r.brier}` : ""}` : "none yet"],
    ["Filtered items you put back", `${r.putBack}`],
  ];
  return (
    <Card className="mt-6 text-sm" data-testid="thinking-report" role="region" aria-label="How you used the AI">
      <h2 className="font-medium">How you used the AI</h2>
      <p className="mt-1 text-xs text-stone-500">Vigie should make you think more, not less. These numbers come only from your own calls in this browser.</p>
      {sb.settled > 0 && (
        <div className="mt-3 rounded-xl border border-ink/[0.1] p-3" data-testid="scoreboard" role="group" aria-label="You against the AI, settled by tripwires">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-stone-500">You vs. the AI · settled by what rivals did next</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div><p className="text-xs text-stone-600">Your picks held up</p><p className="font-mono text-2xl tabular-nums text-ink">{sb.you}<span className="text-sm text-stone-500"> of {sb.settled}</span></p></div>
            <div><p className="text-xs text-stone-600">Always taking the AI&apos;s first explanation</p><p className="font-mono text-2xl tabular-nums text-ink">{sb.ai}<span className="text-sm text-stone-500"> of {sb.settled}</span></p></div>
          </div>
          <p className="mt-2 text-xs text-stone-700">{scoreboardLine(sb)}{sb.same ? ` On ${sb.same} of these you picked the AI's first explanation anyway (the cards hide which one it was).` : ""} A tripwire backs an explanation; it does not prove it.</p>
        </div>
      )}
      <dl className={compact ? "mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3" : "mt-2 grid grid-cols-1 gap-y-1 sm:grid-cols-2 sm:gap-x-6"}>
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-stone-100 py-0.5">
            <dt className="text-stone-600">{k}</dt><dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {r.overconfidencePts != null && (
        <p className="mt-2 text-xs text-stone-600">
          {Math.abs(r.overconfidencePts) < 10 ? "Your confidence matches how often you were right, so far." : r.overconfidencePts > 0 ? `On settled calls you were about ${r.overconfidencePts} points more confident than your hit rate.` : `On settled calls you were about ${-r.overconfidencePts} points less confident than your hit rate.`}
        </p>
      )}
      {r.nudges.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-stone-700">{r.nudges.map((n) => <li key={n}>{n}</li>)}</ul>}
    </Card>
  );
}
