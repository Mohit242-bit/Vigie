"use client";
import { useState } from "react";
import type { Opportunity } from "@/lib/types";
import { Badge, Btn, Card } from "@/components/ui/bits";
import { budgetCheck } from "@/lib/opportunities/budget";
import { toast } from "@/components/ui/toast";

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

/** "2026-10" → "October 2026" */
const monthName = (ym: string) => { const [y, m] = ym.split("-").map(Number); return y && m ? new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : ym; };

export function OppCard({ o, goItems, budget, state, onDecide }: { o: Opportunity; goItems: Opportunity[]; budget: number; state?: string; onDecide: (c: "go" | "skip" | "maybe", reason?: string) => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const bc = budgetCheck(goItems, o, budget);
  const s = o.score;
  // Confirms each call the moment it is saved, and says what a "Go" does to the month's hours.
  const decide = (c: "go" | "skip" | "maybe", reason?: string) => void Promise.resolve(onDecide(c, reason)).then(() => toast(
    c === "go" ? (bc.overBudget ? `Going. ${monthName(bc.month)} is now ${bc.over} h over your ${budget} h budget.` : `Going. ${monthName(bc.month)}: ${bc.total} of your ${budget} h.`)
      : c === "maybe" ? "Saved for later." : "Skipped. You can put it back from the Decision log."));
  return (
    <Card>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <a href={o.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{o.title}</a>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-stone-600">
            <Badge>{o.kind.replace("_", " ")}</Badge><Badge tone="blue">{o.source}</Badge>
            <span>{o.mode === "online" ? "Online" : o.locationText || [o.city, o.state].filter(Boolean).join(", ") || "Location unknown"}{s?.distanceKm != null && o.mode !== "online" ? ` · ${s.distanceKm.toLocaleString()} km away` : ""}</span>
            {o.deadlineAt && <span>· deadline {fmt(o.deadlineAt)}</span>}
            {o.startAt && !o.deadlineAt && <span>· starts {fmt(o.startAt)}</span>}
            {o.prizeText && <span>· {o.prizeText}</span>}
          </div>
          {(o.flags.length > 0 || (bc.overBudget && !state)) && <div className="mt-1.5 flex flex-wrap gap-1">
            {o.flags.map((f) => <Badge key={f} tone="amber">{f.replace(/_/g, " ")}</Badge>)}
            {bc.overBudget && !state && <Badge tone="amber">+{bc.over} h over your {monthName(bc.month).split(" ")[0]} budget</Badge>}
          </div>}
        </div>
        <div className="text-right text-xs text-stone-500">{s && <div className="text-base font-semibold text-stone-900">{Math.round(s.total * 100)}</div>}<div>~{o.estHours ?? "?"} h</div></div>
      </div>
      {s && <button className="mt-2 text-xs text-stone-500 underline" onClick={() => setOpen(!open)}>{open ? "Hide" : "Why this rank?"}</button>}
      {open && s && <p className="mt-1 text-xs text-stone-600">Location {Math.round(s.loc * 100)} · Fit {Math.round(s.fit * 100)} · Value {Math.round(s.value * 100)} · Urgency {Math.round(s.urgency * 100)} · Quality {Math.round(s.quality * 100)}{s.costPenalty ? ` · Time cost −${Math.round(s.costPenalty * 100)}` : ""}</p>}
      {open && bc.overBudget && !state && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Going would put {monthName(bc.month)} at {bc.total} h, {bc.over} h over your budget{bc.daysLost >= 1 ? ` (about ${bc.daysLost} working day${bc.daysLost === 1 ? "" : "s"})` : ""}. {bc.droppable.length ? `You'd want to drop: ${bc.droppable.map((d) => d.title).slice(0, 2).join(", ")}.` : ""}</p>}
      <div className="mt-3 flex gap-2">
        {state ? <Badge tone={state === "go" ? "green" : "gray"}>You said: {state}</Badge> : <>
          <Btn variant="primary" className="!px-5" onClick={() => decide("go")}>Go</Btn>
          <Btn onClick={() => decide("maybe")}>Maybe later</Btn>
          <Btn variant="ghost" onClick={() => decide("skip", "not for me")}>Skip</Btn>
        </>}
      </div>
    </Card>
  );
}
