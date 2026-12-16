import { createEvents, type EventAttributes } from "ics";
import type { Opportunity } from "@/lib/types";

const dateArr = (iso: string): [number, number, number, number, number] => {
  const d = new Date(iso);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()];
};
const dayArr = (iso: string): [number, number, number] => dateArr(iso).slice(0, 3) as [number, number, number];
const nextDay = (iso: string): [number, number, number] => dayArr(new Date(Date.parse(iso) + 86_400_000).toISOString());

/** One event per Go item, plus an all-day "Deadline: …" event when a deadline exists. */
export function buildIcs(items: Opportunity[]): string {
  const events: EventAttributes[] = [];
  for (const o of items) {
    const common = { title: o.title, description: `${o.kind} · ${o.organizer ?? ""}\n${o.url}`.trim(), url: o.url, location: o.locationText ?? [o.city, o.state].filter(Boolean).join(", ") };
    if (o.startAt) {
      const end = o.endAt && Date.parse(o.endAt) > Date.parse(o.startAt) ? o.endAt : new Date(Date.parse(o.startAt) + 2 * 3600_000).toISOString();
      events.push({ ...common, start: dateArr(o.startAt), end: dateArr(end), startInputType: "utc", startOutputType: "utc", endInputType: "utc", endOutputType: "utc" });
    }
    if (o.deadlineAt) events.push({ ...common, title: `Deadline: ${o.title}`, start: dayArr(o.deadlineAt), end: nextDay(o.deadlineAt) });
  }
  if (!events.length) return "";
  const { error, value } = createEvents(events);
  if (error) throw error;
  return value ?? "";
}
