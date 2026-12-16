"use client";
import { useState } from "react";
import type { Belief, Change, Hypothesis } from "@/lib/types";
import { Badge, Btn, Card } from "@/components/ui/bits";
import { unifiedDiff } from "@/lib/engine/unifiedDiff";
import { signalsText } from "@/lib/rivals/pipeline";
import { buildChallenge } from "@/lib/rivals/challenge";

export interface ChangeCardProps {
  change: Change; rivalName: string;
  decision?: string; belief?: Belief;
  onDecide?: (choice: "act" | "watch" | "ignore", hypothesisId: string | "custom", confidence: number, custom?: string) => void;
  /** Replay: show hypotheses' tripwire outcomes. */
  hypothesisState?: (h: Hypothesis) => string;
  /** The founder's earlier calls: used to show how they did at this confidence before they lock in a high one. */
  pastCalls?: Belief[];
}

export function ChangeCard({ change: c, rivalName, decision, belief, onDecide, hypothesisState, pastCalls }: ChangeCardProps) {
  const a = c.analysis;
  const [hyp, setHyp] = useState<string>(belief?.hypothesisId ?? a?.hypotheses[0]?.id ?? "custom");
  const [conf, setConf] = useState(belief ? belief.confidence * 100 : 60);
  const [custom, setCustom] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [asked, setAsked] = useState<"act" | "watch" | "ignore" | null>(null);
  const unverified = !!a && a.verifiedQuoteCount === 0;
  const challenge = asked ? buildChallenge(a, hyp, conf / 100, pastCalls ?? []) : null;
  // A high-confidence call is checked against the best competing explanation first. Lower confidence goes straight through.
  function submit(choice: "act" | "watch" | "ignore") {
    if (buildChallenge(a, hyp, conf / 100, pastCalls ?? [])) setAsked(choice);
    else onDecide?.(choice, hyp, conf / 100, custom);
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
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Possible explanations (hypotheses, not facts)</p>
          {a.hypotheses.map((h) => (
            <label key={h.id} className="flex gap-2 rounded border border-stone-200 p-2 text-sm">
              {onDecide && !decision && <input type="radio" name={`h-${c.id}`} checked={hyp === h.id} onChange={() => setHyp(h.id)} />}
              <span><b>{h.label}.</b> {h.explanation}
                <span className="mt-1 block text-xs text-stone-500">Watching for: {h.tripwires.map((t) => t.description).join("; ")}{h.source === "library" ? " · standard hypothesis" : ""}{hypothesisState ? ` · ${hypothesisState(h)}` : ""}</span></span>
            </label>
          ))}
          {a.questionsForFounder.length > 0 && <ul className="list-disc pl-5 text-xs text-stone-600">{a.questionsForFounder.map((q) => <li key={q}>{q}</li>)}</ul>}
        </div>
      )}
      {onDecide && !decision && (
        <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
          <label className="flex items-center gap-2 text-sm"><input type="radio" name={`h-${c.id}`} checked={hyp === "custom"} onChange={() => setHyp("custom")} /> My own take: <input value={custom} onChange={(e) => setCustom(e.target.value)} className="flex-1 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
          <label className="flex items-center gap-3 text-sm">How sure are you? <input type="range" min={50} max={95} step={5} value={conf} onChange={(e) => setConf(Number(e.target.value))} /> {conf}%</label>
          {challenge && asked ? (
            <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm" role="group" aria-label="Check your confidence" data-testid="devils-advocate">
              <p className="font-medium">You are {conf}% sure. What would make you wrong?</p>
              {challenge.alternatives.map((alt) => (
                <p key={alt.label} className="text-stone-800"><b>{alt.label}.</b> {alt.explanation}{alt.watch.length ? <span className="block text-xs text-stone-600">You would see it if: {alt.watch.join("; ")}.</span> : null}</p>
              ))}
              <p className="text-xs text-stone-700">{challenge.history ? `Your settled calls at ${challenge.history.range} were backed ${Math.round(challenge.history.hitRate * 100)}% of the time (${challenge.history.n} so far).` : "You have no settled calls at this confidence yet, so there is no track record to lean on."}</p>
              <div className="flex flex-wrap gap-2">
                <Btn variant="primary" onClick={() => onDecide?.(asked, hyp, conf / 100, custom)}>Keep {conf}%</Btn>
                <Btn onClick={() => { const lower = Math.round(challenge.lowerTo * 100); setConf(lower); onDecide?.(asked, hyp, lower / 100, custom); }}>Lower to {Math.round(challenge.lowerTo * 100)}%</Btn>
                <Btn variant="ghost" onClick={() => setAsked(null)}>Go back</Btn>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Btn variant="primary" onClick={() => submit("act")}>Act on it</Btn>
              <Btn onClick={() => submit("watch")}>Keep watching</Btn>
              <Btn variant="ghost" onClick={() => submit("ignore")}>Ignore</Btn>
            </div>
          )}
        </div>
      )}
      {decision && <p className="mt-3 text-xs text-stone-600">You chose: <b>{decision}</b>{belief ? ` · ${Math.round(belief.confidence * 100)}% sure` : ""}{belief?.outcome != null ? ` · outcome: ${belief.outcome ? "your pick held up" : "a different explanation fired"}` : ""}</p>}
    </Card>
  );
}
