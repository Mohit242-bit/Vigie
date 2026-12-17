import type { Opportunity } from "@/lib/types";
import { safeFetch } from "@/lib/engine/fetch.server";
import { kindFromText } from "./common";

interface LumaItem {
  event: {
    api_id: string; name: string; url: string; start_at?: string; end_at?: string; location_type?: string;
    coordinate?: { latitude?: number; longitude?: number } | null;
    geo_address_info?: { city?: string; region?: string; country_code?: string } | null;
  };
  guest_count?: number;
}

export function mapLuma(html: string): Opportunity[] {
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return [];
  let events: LumaItem[] = [];
  try { events = JSON.parse(m[1])?.props?.pageProps?.initialData?.data?.events ?? []; } catch { return []; }
  return events.filter((i) => i?.event?.api_id).map(({ event: e, guest_count }) => {
    const g = e.geo_address_info ?? {};
    let kind = kindFromText(e.name);
    if (kind === "other" || kind === "competition") kind = /summit|conference|conclave|expo/i.test(e.name) ? "conference" : "meetup";
    return {
      id: `lu_${e.api_id}`, source: "luma" as const, kind, title: e.name, url: `https://luma.com/${e.url}`,
      mode: e.location_type === "online" ? ("online" as const) : ("in_person" as const),
      city: g.city, state: g.region, countryCode: g.country_code,
      lat: e.coordinate?.latitude, lon: e.coordinate?.longitude, startAt: e.start_at, endAt: e.end_at,
      registrations: guest_count, themes: [], flags: [], status: "new" as const,
    };
  });
}

export async function fetchLuma(citySlug: string): Promise<Opportunity[]> {
  if (!/^[a-z-]{2,30}$/.test(citySlug)) return [];
  const r = await safeFetch(`https://luma.com/${citySlug}`, { maxBytes: 3_000_000 });
  if (r.status === 404) return []; // no page for this city: no events, not an outage (an outage falls back to saved events)
  if (!r.ok) throw new Error(r.error ?? `HTTP ${r.status}`);
  if (new URL(r.finalUrl).pathname.startsWith("/discover")) return []; // no city page
  return mapLuma(r.body);
}
