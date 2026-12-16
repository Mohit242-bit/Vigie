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
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/10 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <span className="text-sm font-semibold text-ink">Brightloom Code</span>
        <span className="rounded-md bg-paper-deep px-2 py-0.5 font-medium">pricing</span>
        <span>a fictional rival · the demo&apos;s third scan</span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-ink">{A.summary}</p>
      <div className="mt-3 space-y-2">
        {A.evidence.map((e) => (
          <blockquote key={e.side} className="border-l-2 border-ink/15 pl-3 text-xs leading-relaxed text-ink-soft">
            {e.quote.split(/\s*⏎\s*/).filter(Boolean).map((l, i) => <span key={i} className="block">{l}</span>)}
            <span className="mt-1 inline-block rounded bg-kelp-soft px-1.5 py-0.5 text-[11px] font-semibold text-kelp">✓ found word for word on the {e.side} page</span>
          </blockquote>
        ))}
      </div>

      {/* Stays on screen once logged, so the answer below reads against the card you decided on. */}
      <fieldset className="mt-5" disabled={!!asked || !!logged}>
        <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-soft">Which explanation do you believe?</legend>
        <p className="mt-1 text-xs text-ink-soft">Hypotheses, not facts. Shown in a shuffled order with none pre-selected, so the list can&apos;t pick for you.</p>
        <div className="mt-3 space-y-2">
          {order.map((i) => {
            const h = A.hypotheses[i];
            return (
              <label key={h.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition-colors ${hyp === h.id ? "border-brass bg-brass-soft/60" : "border-ink/10 hover:border-ink/25"} ${logged && hyp !== h.id ? "opacity-50" : ""}`}>
                <input type="radio" name="sample-h" value={h.id} className="mt-1 accent-[#13213a]" checked={hyp === h.id} onChange={() => setHyp(h.id)} />
                <span>
                  <span className="font-semibold text-ink">{h.label}.</span> <span className="text-ink-soft">{h.explanation}</span>
                  <span className="mt-1 block text-xs text-ink-soft">Watching for: {h.tripwires.map((t) => t.description).join("; ")}</span>
                </span>
              </label>
            );
          })}
        </div>
        <label className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink">
          <span>How sure are you?</span>
          <input type="range" min={50} max={95} step={5} value={conf} onChange={(e) => setConf(Number(e.target.value))} aria-valuetext={`${conf} percent`} className="w-48 accent-[#13213a]" />
          <span className={`w-12 font-semibold tabular-nums ${conf >= 80 ? "text-coral" : "text-ink"}`}>{conf}%</span>
        </label>
        {!asked && !logged && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" disabled={!hyp} onClick={() => submit("act")} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-ink/20">Act on it</button>
            <button type="button" disabled={!hyp} onClick={() => submit("watch")} className="rounded-lg border border-ink/20 bg-white px-4 py-2 text-sm font-semibold text-ink transition disabled:cursor-not-allowed disabled:text-ink/30">Keep watching</button>
            <button type="button" onClick={() => submit("ignore")} className="rounded-lg px-3 py-2 text-sm font-medium text-ink-soft underline-offset-4 hover:underline">Ignore</button>
            {!hyp && <span className="font-hand text-xl text-coral">locked until you choose</span>}
          </div>
        )}
      </fieldset>

      {challenge && !logged && (
        <div className="mt-4 rounded-xl border border-brass/50 bg-brass-soft/50 p-4 text-sm" role="alert">
          <p className="font-semibold text-ink">You are {conf}% sure. Before you lock it in, here is the case against your pick.</p>
          <ul className="mt-2 space-y-2">
            {challenge.alternatives.map((alt) => (
              <li key={alt.label}><b>{alt.label}.</b> <span className="text-ink-soft">{alt.explanation}</span>
                <span className="block text-xs text-ink-soft">You would see: {alt.watch.join("; ")}</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-soft">{challenge.history ? `Your settled calls at ${challenge.history.range} were backed ${Math.round(challenge.history.hitRate * 100)}% of the time.` : "You have no settled calls at this confidence yet, so there is no track record to lean on."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setLogged({ choice: asked!, hyp, conf, challenge: "kept" })} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">Keep {conf}%</button>
            <button type="button" onClick={() => { const lower = Math.round(challenge.lowerTo * 100); setConf(lower); setLogged({ choice: asked!, hyp, conf: lower, challenge: "lowered" }); }} className="rounded-lg border border-ink/20 bg-white px-4 py-2 text-sm font-semibold text-ink">Lower to {Math.round(challenge.lowerTo * 100)}%</button>
            <button type="button" onClick={() => setAsked(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-ink-soft underline-offset-4 hover:underline">Go back</button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {logged && (
          <div className="mt-5 rounded-xl bg-paper p-4 text-sm">
            {pickedH ? (
              <>
                <p className="font-semibold text-ink">Logged: you chose to {CHOICE_TEXT[logged.choice]}, believing “{pickedH.label}” at {logged.conf}%{logged.challenge === "lowered" ? ", lowered after the challenge" : logged.challenge === "kept" ? ", kept after the challenge" : ""}.</p>
                <p className="mt-1 text-ink-soft">Tripwires now armed for your pick: {pickedH.tripwires.map((t) => `${t.description} (within ${t.windowDays} days)`).join("; ")}.</p>
                <p className="mt-2 text-ink">
                  Two scans later in the demo, Brightloom adds a $60 Business plan.{" "}
                  {outcome?.heldUp
                    ? <>That fires your tripwire “{outcome.fired[0]}”, so the call settles itself: <b>it held up</b>.</>
                    : <>That fires the other two explanations&apos; tripwires, not yours, so the call settles itself: <b>a different explanation fired</b>. It still counts toward your track record.</>}
                </p>
                <p className="mt-1 text-xs text-ink-soft">For your own “How you used the AI” report: the model listed this explanation {ORDINAL[modelRank]}; you saw it {ORDINAL[shownRank]}.</p>
              </>
            ) : (
              <p className="text-ink">Ignored without taking a position. It stays in the Decision log, where one click puts it back.</p>
            )}
            <button type="button" onClick={reset} className="mt-3 text-xs font-medium text-ink underline underline-offset-4">Try again</button>
          </div>
        )}
      </div>
      <p className="mt-4 text-[11px] text-ink-soft">Same code as the app (<code>lib/rivals/order.ts</code>, <code>lib/rivals/challenge.ts</code>); the card is the one the model wrote when the demo was recorded. Nothing here is saved.</p>
    </div>
  );
}
