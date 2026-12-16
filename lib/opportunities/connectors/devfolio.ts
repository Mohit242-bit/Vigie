import type { Opportunity } from "@/lib/types";
import { fetchJson } from "@/lib/engine/fetch.server";
import countries from "@/data/geo/countries.json";

interface DevfolioSource {
  uuid: string; name: string; slug: string; city?: string | null; state?: string | null; country?: string | null;
  is_online?: boolean; location?: string | null; starts_at?: string; ends_at?: string; themes?: { name: string }[];
  participants_count?: number; hackathon_setting?: { reg_ends_at?: string; women_only?: boolean; external_apply_url?: string | null };
}
export interface DevfolioResponse { hits?: { hits?: { _source: DevfolioSource }[] } }

export function mapDevfolio(json: DevfolioResponse): Opportunity[] {
  return (json.hits?.hits ?? []).map(({ _source: s }) => {
    const cc = s.country ? (countries as Record<string, string>)[s.country.toLowerCase()] : undefined;
    return {
      id: `df_${s.uuid}`, source: "devfolio" as const, kind: "hackathon" as const, title: s.name, url: `https://${s.slug}.devfolio.co/`,
      mode: s.is_online ? ("online" as const) : ("in_person" as const),
      locationText: s.location ?? undefined, city: s.city ?? undefined, state: s.state ?? undefined, countryCode: cc,
      startAt: s.starts_at, endAt: s.ends_at, deadlineAt: s.hackathon_setting?.reg_ends_at ?? s.ends_at,
      registrations: s.participants_count, themes: (s.themes ?? []).map((t) => t.name),
      flags: s.hackathon_setting?.women_only ? ["women_only"] : [], status: "new" as const,
    };
  });
}

export async function fetchDevfolio(): Promise<Opportunity[]> {
  const out: Opportunity[] = [];
  const seen = new Set<string>();
  for (const type of ["application_open", "upcoming"]) {
    try {
      const json = await fetchJson<DevfolioResponse>("https://api.devfolio.co/api/search/hackathons", { method: "POST", body: { type, from: 0, size: 50 } });
      for (const o of mapDevfolio(json)) if (!seen.has(o.id)) { seen.add(o.id); out.push(o); }
    } catch (e) {
      if (type === "application_open") throw e; // the main query failing is an error; "upcoming" is best-effort
    }
  }
  return out;
}
