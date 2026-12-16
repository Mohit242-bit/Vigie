"use client";
import { useMemo, useState } from "react";
import type { Belief, Change, Hypothesis } from "@/lib/types";
import { Badge, Btn, Card } from "@/components/ui/bits";
import { unifiedDiff } from "@/lib/engine/unifiedDiff";
import { signalsText } from "@/lib/rivals/pipeline";
import { buildChallenge } from "@/lib/rivals/challenge";
import { shuffledOrder } from "@/lib/rivals/order";

/** How the call was made, for the founder's own "How you used the AI" report. */
export interface CallMeta { modelRank?: number; shownRank?: number; challenge?: "kept" | "lowered" }
type Choice = "act" | "watch" | "ignore";

export interface ChangeCardProps {
  change: Change; rivalName: string;
  decision?: string; belief?: Belief;
  /** `hypothesisId` is "" when the founder ignores the change without taking a position. */
  onDecide?: (choice: Choice, hypothesisId: string | "custom", confidence: number, custom?: string, meta?: CallMeta) => void;
  /** Replay: show hypotheses' tripwire outcomes. */
  hypothesisState?: (h: Hypothesis) => string;
  /** The founder's earlier calls: used to show how they did at this confidence before they lock in a high one. */
  pastCalls?: Belief[];
}

export function ChangeCard({ change: c, rivalName, decision, belief, onDecide, hypothesisState, pastCalls }: ChangeCardProps) {
  const a = c.analysis;
  // No explanation is pre-selected: the founder has to choose one (or write their own) before acting on it.
  const [hyp, setHyp] = useState<string>(belief?.hypothesisId ?? "");
  const [conf, setConf] = useState(belief ? belief.confidence * 100 : 60);
  const [custom, setCustom] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [asked, setAsked] = useState<Choice | null>(null);
  const order = useMemo(() => (a ? shuffledOrder(a.hypotheses.length, c.id) : []), [a, c.id]);
  const shown = order.map((i) => a!.hypotheses[i]);
  const unverified = !!a && a.verifiedQuoteCount === 0;
  const challenge = asked ? buildChallenge(a, hyp, conf / 100, pastCalls ?? []) : null;
  const picked = hyp === "custom" ? !!custom.trim() : !!hyp;

  function meta(extra?: Pick<CallMeta, "challenge">): CallMeta {
    const modelRank = a?.hypotheses.findIndex((h) => h.id === hyp) ?? -1;
    return modelRank >= 0 ? { modelRank, shownRank: order.indexOf(modelRank), ...extra } : { ...extra };
  }
  // A high-confidence call is checked against the best competing explanation first. Lower confidence goes straight through.
  function submit(choice: Choice) {
    if (choice === "ignore" && !picked) return onDecide?.("ignore", "", conf / 100);
    if (!picked) return;
    if (buildChallenge(a, hyp, conf / 100, pastCalls ?? [])) setAsked(choice);
    else onDecide?.(choice, hyp, conf / 100, custom, meta());
  }
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
        <span className="text-sm font-medium text-stone-900">{rivalName}</span>
        <Badge>{c.triage?.category ?? c.sourceType}</Badge>
        <span>{c.toAt.slice(0, 10)}</span>
        {unverified && <Badge tone="amber">Unverified: no quote could be matched to the page</Badge>}
        {c.evidenceUrlAfter && <a className="underline" href={c.evidenceUrlAfter} target="_blank" rel="noopener noreferrer">after</a>}
        {c.evidenceUrlBefore && <a className="underline" href={c.evidenceUrlBefore} target="_blank" rel="noopener noreferrer">before</a>}
      </div>
      <p className="mt-2 text-sm">{a?.summary ?? signalsText(c)}</p>
      {signalsText(c) && a && <p className="mt-1 text-xs text-stone-500">Signals: {signalsText(c)}</p>}
      {a?.evidence.map((e, i) => (
        <blockquote key={i} className="mt-2 border-l-2 border-stone-300 pl-2 text-xs text-stone-700">“{e.quote}” <Badge tone={e.verified ? "green" : "amber"}>{e.verified ? `found on the ${e.side} page` : "not found on page"}</Badge></blockquote>
      ))}
      <button className="mt-2 text-xs underline text-stone-500" onClick={() => setShowDiff(!showDiff)}>{showDiff ? "Hide" : "Show"} raw diff</button>
      {showDiff && <pre className="mt-1 max-h-60 overflow-auto rounded bg-stone-100 p-2 text-xs">{unifiedDiff(c.hunks)}</pre>}
      {a && (
        <fieldset className="mt-3 space-y-2">
          <legend className="text-xs font-medium uppercase tracking-wide text-stone-500">Possible explanations (hypotheses, not facts)</legend>
          {onDecide && !decision && <p className="text-xs text-stone-500">Shown in random order, so the list order can&apos;t steer you. Which one do you believe?</p>}
          {shown.map((h) => (
            <label key={h.id} className="flex gap-2 rounded border border-stone-200 p-2 text-sm">
              {onDecide && !decision && <input type="radio" name={`h-${c.id}`} checked={hyp === h.id} onChange={() => setHyp(h.id)} />}
              <span><b>{h.label}.</b> {h.explanation}
                <span className="mt-1 block text-xs text-stone-500">Watching for: {h.tripwires.map((t) => t.description).join("; ")}{h.source === "library" ? " · standard hypothesis" : ""}{hypothesisState ? ` · ${hypothesisState(h)}` : ""}</span></span>
            </label>
          ))}
          {a.questionsForFounder.length > 0 && <ul className="list-disc pl-5 text-xs text-stone-600">{a.questionsForFounder.map((q) => <li key={q}>{q}</li>)}</ul>}
        </fieldset>
      )}
      {onDecide && !decision && (
        <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
          <label className="flex items-center gap-2 text-sm"><input type="radio" name={`h-${c.id}`} checked={hyp === "custom"} onChange={() => setHyp("custom")} /> My own take: <input value={custom} onChange={(e) => { setCustom(e.target.value); if (e.target.value) setHyp("custom"); }} aria-label="Your own explanation" className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
          <label className="flex items-center gap-3 text-sm">How sure are you? <input type="range" min={50} max={95} step={5} value={conf} onChange={(e) => setConf(Number(e.target.value))} aria-label="How sure are you" /> {conf}%</label>
          {challenge && asked ? (
            <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm" role="group" aria-label="Check your confidence" data-testid="devils-advocate">
              <p className="font-medium">You are {conf}% sure. What would make you wrong?</p>
              {challenge.alternatives.map((alt) => (
                <p key={alt.label} className="text-stone-800"><b>{alt.label}.</b> {alt.explanation}{alt.watch.length ? <span className="block text-xs text-stone-600">You would see it if: {alt.watch.join("; ")}.</span> : null}</p>
              ))}
              <p className="text-xs text-stone-700">{challenge.history ? `Your settled calls at ${challenge.history.range} were backed ${Math.round(challenge.history.hitRate * 100)}% of the time (${challenge.history.n} so far).` : "You have no settled calls at this confidence yet, so there is no track record to lean on."}</p>
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" onClick={() => onDecide?.(asked, hyp, conf / 100, custom, meta({ challenge: "kept" }))}>Keep {conf}%</Btn>
                <Btn onClick={() => { const lower = Math.round(challenge.lowerTo * 100); setConf(lower); onDecide?.(asked, hyp, lower / 100, custom, meta({ challenge: "lowered" })); }}>Lower to {Math.round(challenge.lowerTo * 100)}%</Btn>
                <Btn variant="ghost" onClick={() => setAsked(null)}>Go back</Btn>
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <Btn variant="primary" disabled={!picked} onClick={() => submit("act")}>Act on it</Btn>
                <Btn disabled={!picked} onClick={() => submit("watch")}>Keep watching</Btn>
                <Btn variant="ghost" onClick={() => submit("ignore")}>Ignore</Btn>
              </div>
              {!picked && <p className="text-xs text-stone-500">{hyp === "custom" ? "Write your explanation first." : "Pick the explanation you believe, or write your own, to act on it or keep watching. Ignore needs no pick."}</p>}
            </>
          )}
        </div>
      )}
      {decision && <p className="mt-3 text-xs text-stone-600">You chose: <b>{decision}</b>{belief ? ` · ${Math.round(belief.confidence * 100)}% sure` : ""}{belief?.outcome != null ? ` · outcome: ${belief.outcome ? "your pick held up" : "a different explanation fired"}` : ""}</p>}
    </Card>
  );
}
