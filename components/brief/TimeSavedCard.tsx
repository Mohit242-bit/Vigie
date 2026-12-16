"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { fmtDuration, readActiveTime } from "@/lib/activeTime";
import { Card } from "@/components/ui/bits";
import type { FounderProfile } from "@/lib/types";

/** Default manual baseline (minutes a week) from docs/TIME_SAVED.md: rivals 45–70, events ~40, leads ~60 → the low end of 2.5–3 h. */
export const DEFAULT_MANUAL_MIN = 150;

/**
 * Time saved, measured: active minutes spent in Vigie on this device (lib/activeTime.ts) against the founder's own estimate of the
 * manual weekly pass. The measured half is real; the manual half is an estimate and says whose estimate it is.
 */
export function TimeSavedCard({ profile, demo }: { profile: FounderProfile; demo: boolean }) {
  const db = getDB();
  const t = useLiveQuery(() => readActiveTime(db), [], null);
  const scans = useLiveQuery(() => db.runs.filter((r) => r.status === "done").count(), [], 0) ?? 0;
  if (!t || (!scans && t.totalMs < 60_000)) return null;
  const manual = profile.manualMinutesPerWeek ?? DEFAULT_MANUAL_MIN;
  const whose = profile.manualMinutesPerWeek ? (demo ? "the fictional founder's estimate" : "your estimate") : "a default estimate";
  if (demo) {
    const perWeek = scans ? t.totalMs / scans : 0;
    return (
      <Card className="mt-6 text-sm" data-testid="time-saved" role="region" aria-label="Time saved">
        <h2 className="font-medium">Time spent, measured</h2>
        <p className="mt-1 text-stone-700">
          You have spent <b>{fmtDuration(t.totalMs)}</b> of active time in this demo{scans ? <> and played {scans} simulated week{scans > 1 ? "s" : ""}: about <b>{fmtDuration(perWeek)}</b> a week, reading and deciding included</> : null}.
          {" "}By hand, the weekly pass on rivals, events and leads takes about {manual} min ({whose}; see the Time-Saved Report).
        </p>
        <p className="mt-1 text-xs text-stone-500">Measured in this browser only: the tab must be open and you must have clicked, typed or scrolled in the last 90 seconds. Nothing is sent anywhere. In your own workspace this card compares each real week.</p>
      </Card>
    );
  }
  const spentMin = t.thisWeekMs / 60_000;
  const saved = Math.max(0, Math.round(manual - spentMin));
  return (
    <Card className="mt-6 text-sm" data-testid="time-saved" role="region" aria-label="Time saved">
      <h2 className="font-medium">Time saved this week</h2>
      <p className="mt-1 text-stone-700">
        You spent <b>{fmtDuration(t.thisWeekMs)}</b> of active time in Vigie this week. Doing the same by hand takes about {manual} min ({whose}; <Link className="underline" href="/settings">change it</Link>).
        {" "}Saved: about <b>{saved} min</b>{manual ? ` (${Math.round((saved / manual) * 100)}%)` : ""}.
      </p>
      <p className="mt-1 text-xs text-stone-500">Measured in this browser only: the tab must be open and you must have clicked, typed or scrolled in the last 90 seconds. {t.weeks > 1 ? `${t.weeks} weeks measured so far, ${fmtDuration(t.totalMs)} in total. ` : ""}Nothing is sent anywhere.</p>
    </Card>
  );
}
