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

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <p className="flex items-center gap-2.5 text-[14px] font-medium text-ink">
    <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brass-soft font-mono text-[11.5px] text-brass">{n}</span>{children}
  </p>
);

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
  const live = !!onDecide && !decision;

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

  const head = (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
      <span className="text-[14px] font-medium text-ink">{rivalName}</span>
      <Badge>{c.triage?.category ?? c.sourceType}</Badge>
      <span className="font-mono text-[11px]">{c.toAt.slice(0, 10)}</span>
      {unverified && <Badge tone="amber">Unverified: no quote could be matched to the page</Badge>}
    </div>
  );
  const verdict = decision && (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
      <span>You chose: <b className="text-ink">{decision}</b>{belief ? ` · ${Math.round(belief.confidence * 100)}% sure` : ""}</span>
      {belief?.outcome != null && <Badge tone={belief.outcome ? "green" : "red"}>outcome: {belief.outcome ? "your pick held up" : "a different explanation fired"}</Badge>}
    </p>
  );
  const proof = (
    <>
      {signalsText(c) && a && <p className="mt-1.5 text-xs text-ink-soft">Signals: {signalsText(c)}</p>}
      {a?.evidence.map((e, i) => (
        <blockquote key={i} className="mt-2 border-l-2 border-ink/20 pl-2.5 text-xs leading-relaxed text-ink-soft">“{e.quote}” <Badge tone={e.verified ? "green" : "amber"}>{e.verified ? `found on the ${e.side} page` : "not found on page"}</Badge></blockquote>
      ))}
      <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-ink-soft">
        <button className="underline underline-offset-4 hover:text-ink" onClick={() => setShowDiff(!showDiff)}>{showDiff ? "Hide" : "Show"} raw diff</button>
        {c.evidenceUrlAfter && <a className="underline underline-offset-4 hover:text-ink" href={c.evidenceUrlAfter} target="_blank" rel="noopener noreferrer">after</a>}
        {c.evidenceUrlBefore && <a className="underline underline-offset-4 hover:text-ink" href={c.evidenceUrlBefore} target="_blank" rel="noopener noreferrer">before</a>}
      </div>
      {showDiff && <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-ink/[0.05] p-2.5 text-xs">{unifiedDiff(c.hunks)}</pre>}
    </>
  );
  const options = a && (
    <fieldset className="space-y-2">
      <legend className={live ? "contents" : "text-xs font-medium uppercase tracking-wide text-ink-soft"}>
        {live ? <Step n={1}>Which explanation do you believe?</Step> : "Possible explanations (hypotheses, not facts)"}
      </legend>
      {live && <p className="pb-1 text-xs text-ink-soft">Possible explanations (hypotheses, not facts), in random order so the order can&apos;t steer you.</p>}
      {shown.map((h) => {
        const on = live ? hyp === h.id : belief?.hypothesisId === h.id;
        return (
          <label key={h.id} className={`flex gap-3 rounded-xl border p-3 text-sm leading-relaxed transition-colors duration-200 ${on ? "border-brass-bright/55 bg-brass-soft/55" : "border-ink/[0.1]"} ${live ? "cursor-pointer hover:border-ink/25" : ""}`}>
            {live && <input type="radio" className="mt-1 shrink-0" name={`h-${c.id}`} checked={hyp === h.id} onChange={() => setHyp(h.id)} />}
            <span><b>{h.label}.</b> {h.explanation}{!live && on && <span className="ml-2 align-middle"><Badge tone="amber">your pick</Badge></span>}
              <span className="mt-1 block text-xs text-ink-soft">Watching for: {h.tripwires.map((t) => t.description).join("; ")}{h.source === "library" ? " · standard hypothesis" : ""}{hypothesisState ? ` · ${hypothesisState(h)}` : ""}</span></span>
          </label>
        );
      })}
      {live && (
        <label className={`flex items-center gap-3 rounded-xl border p-3 text-sm transition-colors ${hyp === "custom" ? "border-brass-bright/55 bg-brass-soft/55" : "border-ink/[0.1]"}`}>
          <input type="radio" className="shrink-0" name={`h-${c.id}`} checked={hyp === "custom"} onChange={() => setHyp("custom")} /> My own take:
          <input value={custom} onChange={(e) => { setCustom(e.target.value); if (e.target.value) setHyp("custom"); }} aria-label="Your own explanation" placeholder="Write it in a line" className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-sm" />
        </label>
      )}
      {a.questionsForFounder.length > 0 && <ul className="list-disc pl-5 pt-1 text-xs text-ink-soft">{a.questionsForFounder.map((q) => <li key={q}>{q}</li>)}</ul>}
    </fieldset>
  );

  // A decided card folds to one line: what changed and what you chose. Open it for the proof and the explanations.
  if (decision) {
    return (
      <Card className="!p-0">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-start gap-3 p-5 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              {head}
              <p className="mt-1.5 line-clamp-2 text-sm text-ink group-open:line-clamp-none">{a?.summary ?? signalsText(c)}</p>
              <div className="mt-2">{verdict}</div>
            </div>
            <svg aria-hidden viewBox="0 0 24 24" className="mt-1 h-4 w-4 shrink-0 text-ink-soft transition-transform duration-200 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="space-y-4 border-t border-ink/[0.07] px-5 pb-5 pt-4">
            <div>{proof}</div>
            {options}
          </div>
        </details>
      </Card>
    );
  }

  return (
    <Card>
      {head}
      <p className="mt-2 text-[15px] leading-relaxed text-ink">{a?.summary ?? signalsText(c)}</p>
      {proof}
      {a && <div className="mt-5">{options}</div>}
      {onDecide && (
        <div className="mt-5 space-y-4">
          <div>
            <Step n={2}>How sure are you?</Step>
            <label className="mt-2 flex items-center gap-4 text-sm">
              <input type="range" min={50} max={95} step={5} value={conf} onChange={(e) => setConf(Number(e.target.value))} aria-label="How sure are you" className="flex-1 sm:max-w-xs" />
              <span className="w-12 font-mono text-[15px] tabular-nums text-ink">{conf}%</span>
            </label>
          </div>
          <div>
            <Step n={3}>Decide</Step>
            {challenge && asked ? (
              <div className="mt-2 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm" role="group" aria-label="Check your confidence" data-testid="devils-advocate">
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
                <div className="mt-2 flex flex-wrap gap-2">
                  <Btn variant="primary" className="!px-5 !py-2" disabled={!picked} onClick={() => submit("act")}>Act on it</Btn>
                  <Btn className="!px-5 !py-2" disabled={!picked} onClick={() => submit("watch")}>Keep watching</Btn>
                  <Btn variant="ghost" className="!py-2" onClick={() => submit("ignore")}>Ignore</Btn>
                </div>
                {!picked && <p className="mt-2 text-xs text-ink-soft">{hyp === "custom" ? "Write your explanation first." : "Pick an explanation in step 1, or write your own, to act on it or keep watching. Ignore needs no pick."}</p>}
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
