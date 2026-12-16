import type { Opportunity } from "@/lib/types";
import { resolveLocation, norm } from "./geo.server";

/** Resolve missing coordinates from location text, clear them for online events. */
export function resolveGeo(o: Opportunity): Opportunity {
  if (o.mode === "online") return { ...o, lat: undefined, lon: undefined };
  if (o.lat != null && o.lon != null) return o;
  const cc = o.countryCode?.toUpperCase();
  const candidates = [[o.city, o.state].filter(Boolean).join(", "), o.locationText ?? ""].filter(Boolean);
  for (const text of candidates) {
    const r = resolveLocation(text, { countryCode: cc, state: o.state });
    if (r.mode === "online") return { ...o, mode: "online", lat: undefined, lon: undefined };
    if (r.lat != null) return { ...o, city: o.city ?? r.city, state: o.state ?? r.state, countryCode: cc ?? r.countryCode, lat: r.lat, lon: r.lon };
    if (r.countryCode && !cc) o = { ...o, countryCode: r.countryCode };
  }
  return o;
}

const day = (iso?: string) => (iso ? iso.slice(0, 10) : "");
/** Dedupe by id, then by normalized title + start day. First occurrence wins. */
export function dedupe(items: Opportunity[]): Opportunity[] {
  const ids = new Set<string>();
  const keys = new Set<string>();
  const out: Opportunity[] = [];
  for (const o of items) {
    const key = `${norm(o.title)}|${day(o.startAt ?? o.deadlineAt)}`;
    if (ids.has(o.id) || keys.has(key)) continue;
    ids.add(o.id); keys.add(key); out.push(o);
  }
  return out;
}

export const normalizeOpportunities = (items: Opportunity[]) => dedupe(items).map(resolveGeo);
