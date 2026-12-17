"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { signalsText } from "@/lib/rivals/pipeline";
import { Badge, Card } from "@/components/ui/bits";

/**
 * The payoff of a scan: a tripwire you were watching has fired. It links the new change back to the older change that armed it
 * and to the call the founder made then, and says plainly whether that call held up. A fired tripwire supports an explanation.
 * It never proves it.
 */
export function FiredTripwires({ limit }: { limit?: number }) {
  const db = getDB();
  const tws = useLiveQuery(() => db.tripwires.where("status").equals("fired").toArray(), [], []) ?? [];
  const hyps = useLiveQuery(() => db.hypotheses.toArray(), [], []) ?? [];
  const changes = useLiveQuery(() => db.changes.toArray(), [], []) ?? [];
  const beliefs = useLiveQuery(() => db.beliefs.toArray(), [], []) ?? [];
  const rivals = useLiveQuery(() => db.rivals.toArray(), [], []) ?? [];
  if (!tws.length) return null;
  const byId = new Map(changes.map((c) => [c.id, c]));
  const backed = new Set(tws.map((t) => t.hypothesisId));
  const rows = [...tws].sort((a, b) => (b.firedAt ?? "").localeCompare(a.firedAt ?? "")).slice(0, limit ?? tws.length).map((t) => {
    const h = hyps.find((x) => x.id === t.hypothesisId);
    const origin = h ? byId.get(h.changeId) : undefined;
    const by = t.firedByChangeId ? byId.get(t.firedByChangeId) : undefined;
    const belief = origin ? beliefs.find((b) => b.changeId === origin.id) : undefined;
    const picked = belief && belief.hypothesisId !== "custom" ? hyps.find((x) => x.id === belief.hypothesisId) : undefined;
    // The explanation the model listed first (cards shuffle them): would leaning on the AI have held up here?
    const first = origin?.analysis?.hypotheses[0]?.source === "ai" ? origin.analysis.hypotheses[0] : undefined;
    return { t, h, origin, by, belief, picked, first, rival: rivals.find((r) => r.id === t.rivalId)?.name ?? "Rival" };
  });
  return (
    <Card className="mb-4 border-emerald-300 bg-emerald-50 text-sm" data-testid="fired-tripwires" role="region" aria-label="Tripwires that fired">
      <h2 className="font-medium">Tripwire{rows.length > 1 ? "s" : ""} fired ({tws.length})</h2>
      <ul className="mt-2 space-y-3">
        {rows.map(({ t, h, origin, by, belief, picked, first, rival }) => (
          <li key={t.id}>
            <p><b>{rival}</b>: “{t.description}” <Badge tone="green">{(t.firedAt ?? "").slice(0, 10)}</Badge></p>
            <p className="mt-0.5 text-stone-700">
              {by ? `It fired on the ${by.toAt.slice(0, 10)} change (${signalsText(by) || "see the card"}). ` : ""}
              {h ? <>That backs <b>“{h.label}”</b>{origin ? <>, one possible explanation for the {origin.toAt.slice(0, 10)} {origin.triage?.category ?? origin.sourceType} change</> : null}. </> : null}
              A fired tripwire supports an explanation. It does not prove it.
            </p>
            {belief && picked && (
              <p className="mt-0.5 text-stone-800">
                Your call then: <b>“{picked.label}”</b> at {Math.round(belief.confidence * 100)}% →{" "}
                {belief.outcome === 1 ? <b className="text-emerald-800">it held up</b> : belief.outcome === 0 ? <b className="text-amber-800">a different explanation was backed</b> : "not settled yet"}
                {belief.outcome === 1 && h && picked.id !== h.id ? " (a tripwire for your pick fired too)" : ""}.
                {first && belief.outcome != null && (first.id === picked.id
                  ? " You picked the AI's first explanation."
                  : <> The AI&apos;s first explanation, “{first.label}”, {backed.has(first.id)
                      ? <b className="text-emerald-800">would have held up{belief.outcome === 1 ? " too" : ""}</b>
                      : <b className="text-amber-800">would have missed{belief.outcome === 0 ? " too" : ""}</b>}.</>)}
              </p>
            )}
            {belief && !picked && belief.hypothesisId === "custom" && <p className="mt-0.5 text-stone-800">Your call then was your own take{belief.customText ? `: “${belief.customText}”` : ""}. Decide for yourself whether this backs it.</p>}
            {!belief && origin && (origin.status === "surfaced" || origin.status === "overturned") && <p className="mt-0.5 text-amber-900">You haven't made a call on that earlier change yet. It is waiting in “Needs you”.</p>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
