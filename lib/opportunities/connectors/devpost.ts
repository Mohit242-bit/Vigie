import type { Opportunity } from "@/lib/types";
import { fetchJson } from "@/lib/engine/fetch.server";
import { parseDigits, parseDevpostDates, toUsd } from "./common";

interface DevpostHackathon {
  id: number; title: string; url: string; displayed_location?: { location?: string }; submission_period_dates?: string;
  prize_amount?: string; registrations_count?: number; organization_name?: string; open_state?: string;
  themes?: { name: string }[]; invite_only?: boolean;
}
export interface DevpostResponse { hackathons: DevpostHackathon[]; meta?: { total_count?: number; per_page?: number } }

const stripHtml = (s: string) => s.replace(/<[^>]*>/g, "").trim();

export function mapDevpost(json: DevpostResponse): Opportunity[] {
  const out: Opportunity[] = [];
  for (const h of json.hackathons ?? []) {
    if (h.open_state && !["open", "upcoming"].includes(h.open_state)) continue;
    const loc = h.displayed_location?.location ?? "";
    const online = /^online$/i.test(loc);
    const dates = parseDevpostDates(h.submission_period_dates ?? "");
    const prizeText = h.prize_amount ? stripHtml(h.prize_amount) : undefined;
    let prizeUsd: number | undefined;
    if (prizeText) {
      const cur = /€/.test(prizeText) ? "EUR" : /£/.test(prizeText) ? "GBP" : /₹/.test(prizeText) ? "INR" : "USD";
      const n = parseDigits(prizeText);
      prizeUsd = n ? Math.round(toUsd(n, cur)) : undefined;
    }
    out.push({
      id: `dp_${h.id}`, source: "devpost", kind: "hackathon", title: h.title, organizer: h.organization_name, url: h.url,
      mode: online ? "online" : loc ? "in_person" : "unknown", locationText: loc || undefined,
      startAt: dates.startAt, deadlineAt: dates.endAt, endAt: dates.endAt,
      prizeText: prizeText || undefined, prizeUsd, registrations: h.registrations_count,
      themes: (h.themes ?? []).map((t) => t.name), flags: h.invite_only ? ["invite_only"] : [], status: "new",
    });
  }
  return out;
}

const devpostPage = (page: number) => fetchJson<DevpostResponse>(`https://devpost.com/api/hackathons?status[]=upcoming&status[]=open&page=${page}`);

/**
 * Page 1 says how many pages there are; the rest are read four at a time (one by one took 8 s for 17 pages).
 * A later page that fails costs only its own hackathons.
 */
export async function fetchDevpost(maxPages = 20, read = devpostPage): Promise<Opportunity[]> {
  const first = await read(1);
  if (!first.hackathons?.length) return [];
  const all = [...mapDevpost(first)];
  const pages = Math.min(maxPages, Math.ceil((first.meta?.total_count ?? 0) / (first.meta?.per_page || 9)));
  for (let p = 2; p <= pages; p += 4) {
    const batch = await Promise.all(Array.from({ length: Math.min(4, pages - p + 1) }, (_, i) => read(p + i).catch(() => null)));
    for (const j of batch) if (j?.hackathons?.length) all.push(...mapDevpost(j));
  }
  return all;
}
