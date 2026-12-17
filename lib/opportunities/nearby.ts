// Events around the founder for the first look: which Luma city page to read, which events are for founders, and what is near.
import type { FounderProfile, Opportunity } from "@/lib/types";
import { haversineKm } from "./geo";
import { themeOverlap } from "./rank";

/** Luma city pages that answered on 2026-12-17: slug, latitude, longitude. */
export const LUMA_CITIES: readonly (readonly [string, number, number])[] = [
  ["paris", 48.857, 2.352], ["london", 51.507, -0.128], ["berlin", 52.52, 13.405], ["amsterdam", 52.37, 4.895], ["barcelona", 41.389, 2.159],
  ["madrid", 40.417, -3.704], ["lisbon", 38.722, -9.139], ["munich", 48.137, 11.576], ["stockholm", 59.329, 18.069], ["zurich", 47.377, 8.541],
  ["tel-aviv", 32.085, 34.782], ["dubai", 25.205, 55.271], ["mumbai", 19.076, 72.878], ["bengaluru", 12.972, 77.595], ["new-delhi", 28.614, 77.209],
  ["singapore", 1.352, 103.82], ["hongkong", 22.32, 114.17], ["tokyo", 35.676, 139.65], ["seoul", 37.567, 126.978], ["sydney", -33.869, 151.209],
  ["sf", 37.775, -122.419], ["la", 34.052, -118.244], ["seattle", 47.606, -122.332], ["nyc", 40.713, -74.006], ["boston", 42.36, -71.059],
  ["chicago", 41.878, -87.63], ["austin", 30.267, -97.743], ["miami", 25.762, -80.192], ["toronto", 43.653, -79.383], ["mexico-city", 19.433, -99.133],
  ["saopaulo", -23.551, -46.633], ["lagos", 6.524, 3.379], ["nairobi", -1.292, 36.822],
];

/**
 * The Luma city page for the founder: the nearest one within 400 km (Pune reads Mumbai's, Gurugram New Delhi's), else a page
 * named after their own city if Luma has one, else none.
 */
export function lumaSlugFor(home: Pick<FounderProfile["home"], "city" | "lat" | "lon">): string | null {
  let best: { slug: string; km: number } | null = null;
  for (const [slug, lat, lon] of LUMA_CITIES) {
    const km = haversineKm(home, { lat, lon });
    if (km <= 400 && (!best || km < best.km)) best = { slug, km };
  }
  if (best) return best.slug;
  const own = home.city.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/[^a-z]+/g, "-").replace(/^-+|-+$/g, "");
  return /^[a-z-]{2,30}$/.test(own) ? own : null;
}

const PITCH = /\b(pitch(es|ing)?|demo ?(day|night)s?|investors?|vcs?|venture|fundrais\w*|raise|angels?|jury|shark tank)\b/i;
const FOUNDERS = /\b(founders?|co-?founders?|startups?|start-ups?|entrepreneurs?|entrepreneuriat|incubat\w*|accelerat\w*)\b/i;

/** "pitch": a place to pitch or meet investors. "founders": a startup crowd. Else null. */
export function pitchTag(o: Pick<Opportunity, "kind" | "title" | "organizer">): "pitch" | "founders" | null {
  if (o.kind === "pitch_competition" || o.kind === "demo_day" || PITCH.test(o.title)) return "pitch";
  if (o.kind === "accelerator" || FOUNDERS.test(`${o.title} ${o.organizer ?? ""}`)) return "founders";
  return null;
}

const DAY = 86_400_000;
/** Near enough to go and pitch: a day trip (Paris–Lyon is 392 km), and always the nearest Luma city chosen above. */
export const NEAR_KM = 400;

/**
 * The events of the next `days` days around the founder: those near home (in person, within 400 km) that are for them
 * (a place to pitch, a startup crowd, or on their topic), and the online ones. `top` is what the Brief shows first.
 */
export function eventsAround(ranked: Opportunity[], p: Pick<FounderProfile, "home" | "sectorTags">, now = new Date(), days = 30) {
  const from = now.getTime() - DAY / 2, until = now.getTime() + days * DAY;
  const upcoming = ranked.filter((o) => {
    const t = Date.parse(o.startAt ?? o.deadlineAt ?? "");
    return Number.isFinite(t) && t >= from && t <= until;
  });
  const km = (o: Opportunity) => o.score?.distanceKm ?? (o.lat != null && o.lon != null ? haversineKm(p.home, { lat: o.lat, lon: o.lon }) : undefined);
  const near = upcoming.filter((o) => o.mode !== "online" && (km(o) ?? Infinity) <= NEAR_KM);
  const forYou = near.filter((o) => pitchTag(o) || themeOverlap(o, p) > 0);
  const online = upcoming.filter((o) => o.mode === "online");
  const pitch = [...forYou, ...online].filter((o) => pitchTag(o) === "pitch");
  const order = (xs: Opportunity[]) => [...xs].sort((a, b) => Number(pitchTag(b) === "pitch") - Number(pitchTag(a) === "pitch") || (b.score?.total ?? 0) - (a.score?.total ?? 0));
  const top = [...new Set([...order(forYou), ...order(online.filter((o) => pitchTag(o) || themeOverlap(o, p) > 0)), ...order(online)])].slice(0, 3);
  return { upcoming, near, forYou, online, pitch, top };
}
