"use client";
import { useMemo, useState } from "react";
import { buildChallenge } from "@/lib/rivals/challenge";
import { shuffledOrder } from "@/lib/rivals/order";
import { SAMPLE_ANALYSIS as A, SAMPLE_CARD_ID, sampleOutcome } from "@/lib/landing/sampleCard";

type Choice = "act" | "watch" | "ignore";
interface Logged { choice: Choice; hyp: string; conf: number; challenge?: "kept" | "lowered" }
const ORDINAL = ["first", "second", "third"];
const CHOICE_TEXT: Record<Choice, string> = { act: "act on it", watch: "keep watching", ignore: "ignore it" };

/**
 * The human checkpoint on one real card, with the app's own code: explanations in the card's shuffled order with none
 * pre-selected, the decision locked until you pick, and the rules-based devil's advocate at 80% or more. Nothing is saved.
 */
export function CheckpointDemo() {
  const order = useMemo(() => shuffledOrder(A.hypotheses.length, SAMPLE_CARD_ID), []);
  const [hyp, setHyp] = useState("");
  const [conf, setConf] = useState(60);
  const [asked, setAsked] = useState<Choice | null>(null);
  const [logged, setLogged] = useState<Logged | null>(null);
  const challenge = asked ? buildChallenge(A, hyp, conf / 100, []) : null;

  function submit(choice: Choice) {
    if (choice === "ignore" && !hyp) return setLogged({ choice, hyp: "", conf });
    if (!hyp) return;
    if (buildChallenge(A, hyp, conf / 100, [])) setAsked(choice);
    else setLogged({ choice, hyp, conf });
  }
  function reset() { setHyp(""); setConf(60); setAsked(null); setLogged(null); }

  const pickedH = A.hypotheses.find((h) => h.id === logged?.hyp);
  const modelRank = pickedH ? A.hypotheses.indexOf(pickedH) : -1;
  const shownRank = modelRank >= 0 ? order.indexOf(modelRank) : -1;
  const outcome = pickedH ? sampleOutcome(pickedH.id) : null;

  return (
    <div className="panel overflow-hidden rounded-[22px]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.07] px-5 py-3 sm:px-6">
        <span className="h-1.5 w-1.5 rounded-full bg-flare shadow-[0_0_10px_#e2603e]" />
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-bone-2">Rivals</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-bone-3">/ Brightloom Code / pricing</span>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.16em] text-bone-3">a fictional rival · scan 3</span>
      </div>
      <div className="p-5 sm:p-6">
      <p className="text-[15.5px] leading-[1.65] text-bone">{A.summary}</p>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {A.evidence.map((e) => (
          <blockquote key={e.side} className="min-w-0 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2.5 font-mono text-[11px] leading-[1.6] text-bone-3">
            <span className="mb-1 block text-[9.5px] uppercase tracking-[0.18em] text-bone-3/80">{e.side === "before" ? "Last week" : "This week"}</span>
            {e.quote.split(/\s*⏎\s*/).filter(Boolean).map((l, i) => <span key={i} className="block truncate text-bone-2">{l}</span>)}
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-moss/35 bg-moss/10 px-2 py-0.5 text-[9.5px] uppercase tracking-[0.12em] text-moss" title={`Found word for word on the ${e.side} page`}>✓ found word for word</span>
          </blockquote>
        ))}
      </div>

      {/* Stays on screen once logged, so the answer below reads against the card you decided on. */}
      <fieldset className="mt-6" disabled={!!asked || !!logged}>
        <legend className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-bone-2">Which explanation do you believe?</legend>
        <p className="mt-1.5 text-[12.5px] text-bone-3">Hypotheses, not facts. Shuffled, with none pre-selected, so the list can&apos;t pick for you.</p>
        <div className="mt-3 space-y-2">
          {order.map((i) => {
            const h = A.hypotheses[i];
            const on = hyp === h.id;
            return (
              <label key={h.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 text-sm transition-[border-color,background-color,opacity] duration-300 ${on ? "border-lamp/60 bg-lamp/[0.07]" : "border-white/[0.08] bg-white/[0.015] hover:border-white/20"} ${logged && !on ? "opacity-40" : ""}`}>
                <input type="radio" name="sample-h" value={h.id} className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#f2a541]" checked={on} onChange={() => setHyp(h.id)} />
                <span>
                  <span className="font-medium text-bone">{h.label}.</span> <span className="text-bone-2">{h.explanation}</span>
                  <span className="mt-1.5 block font-mono text-[10.5px] leading-relaxed text-bone-3">Watching for: {h.tripwires.map((t) => t.description).join("; ")}</span>
                </span>
              </label>
            );
          })}
        </div>
        <label className="mt-5 flex flex-wrap items-center gap-4 text-sm text-bone">
          <span>How sure are you?</span>
          <input type="range" min={50} max={95} step={5} value={conf} onChange={(e) => setConf(Number(e.target.value))} aria-valuetext={`${conf} percent`} className="w-48 accent-[#f2a541]" />
          <span className={`w-12 font-mono text-[15px] tabular-nums ${conf >= 80 ? "text-flare" : "text-bone"}`}>{conf}%</span>
        </label>
        {!asked && !logged && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button type="button" disabled={!hyp} onClick={() => submit("act")} className="h-10 rounded-full bg-bone px-5 text-sm font-medium text-night transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-bone/30">Act on it</button>
            <button type="button" disabled={!hyp} onClick={() => submit("watch")} className="h-10 rounded-full border border-white/15 px-5 text-sm font-medium text-bone transition hover:border-white/30 disabled:cursor-not-allowed disabled:text-bone/30 disabled:hover:border-white/15">Keep watching</button>
            <button type="button" onClick={() => submit("ignore")} className="h-10 rounded-full px-3 text-sm font-medium text-bone-3 underline-offset-4 hover:text-bone hover:underline">Ignore</button>
            {!hyp && <span className="ml-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-lamp">Locked until you choose</span>}
          </div>
        )}
      </fieldset>

      {challenge && !logged && (
        <div className="mt-5 rounded-xl border border-lamp/35 bg-lamp/[0.06] p-4 text-sm" role="alert">
          <p className="font-medium text-bone">You are {conf}% sure. Before you lock it in, here is the case against your pick.</p>
          <ul className="mt-3 space-y-2.5">
            {challenge.alternatives.map((alt) => (
              <li key={alt.label} className="text-bone-2"><span className="font-medium text-bone">{alt.label}.</span> {alt.explanation}
                <span className="mt-1 block font-mono text-[10.5px] text-bone-3">You would see: {alt.watch.join("; ")}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] text-bone-3">{challenge.history ? `Your settled calls at ${challenge.history.range} were backed ${Math.round(challenge.history.hitRate * 100)}% of the time.` : "You have no settled calls at this confidence yet, so there is no track record to lean on."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setLogged({ choice: asked!, hyp, conf, challenge: "kept" })} className="h-10 rounded-full bg-bone px-5 text-sm font-medium text-night">Keep {conf}%</button>
            <button type="button" onClick={() => { const lower = Math.round(challenge.lowerTo * 100); setConf(lower); setLogged({ choice: asked!, hyp, conf: lower, challenge: "lowered" }); }} className="h-10 rounded-full border border-white/15 px-5 text-sm font-medium text-bone hover:border-white/30">Lower to {Math.round(challenge.lowerTo * 100)}%</button>
            <button type="button" onClick={() => setAsked(null)} className="h-10 rounded-full px-3 text-sm font-medium text-bone-3 underline-offset-4 hover:text-bone hover:underline">Go back</button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {logged && (
          <div className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm">
            {pickedH ? (
              <>
                <p className="font-medium text-bone">Logged: you chose to {CHOICE_TEXT[logged.choice]}, believing “{pickedH.label}” at {logged.conf}%{logged.challenge === "lowered" ? ", lowered after the challenge" : logged.challenge === "kept" ? ", kept after the challenge" : ""}.</p>
                <p className="mt-1.5 text-bone-3">Tripwires now armed for your pick: {pickedH.tripwires.map((t) => `${t.description} (within ${t.windowDays} days)`).join("; ")}.</p>
                <p className="mt-3 text-bone-2">
                  Two scans later in the demo, Brightloom adds a $60 Business plan.{" "}
                  {outcome?.heldUp
                    ? <>That fires your tripwire “{outcome.fired[0]}”, so the call settles itself: <b className="font-medium text-moss">it held up</b>.</>
                    : <>That fires the other two explanations&apos; tripwires, not yours, so the call settles itself: <b className="font-medium text-lamp">a different explanation fired</b>. It still counts toward your track record.</>}
                </p>
                <p className="mt-2 font-mono text-[10.5px] text-bone-3">For your own “How you used the AI” report: the model listed this explanation {ORDINAL[modelRank]}; you saw it {ORDINAL[shownRank]}.</p>
              </>
            ) : (
              <p className="text-bone-2">Ignored without taking a position. It stays in the Decision log, where one click puts it back.</p>
            )}
            <button type="button" onClick={reset} className="mt-3 text-[13px] font-medium text-bone underline decoration-white/25 underline-offset-4 hover:decoration-lamp">Try again</button>
          </div>
        )}
      </div>
      <p className="mt-5 font-mono text-[10px] leading-relaxed text-bone-3">Same code as the app: lib/rivals/order.ts and lib/rivals/challenge.ts. The card is the one the model wrote when the demo was recorded. Nothing here is saved.</p>
      </div>
    </div>
  );
}
