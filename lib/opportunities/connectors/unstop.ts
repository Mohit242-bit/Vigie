import type { Opportunity } from "@/lib/types";
import { fetchJson } from "@/lib/engine/fetch.server";
import { kindFromText, PITCH_RE, toUsd } from "./common";

interface UnstopItem {
  id: number; title: string; type?: string; subtype?: string; organisation?: { name?: string }; end_date?: string; region?: string;
  address_with_country_logo?: { city?: string; state?: string; address?: string; country?: { iso?: string } } | null;
  seo_url?: string; public_url?: string; isPaid?: boolean | number; registerCount?: number; regn_open?: number | boolean;
  prizes?: { cash?: number | null; currencyCode?: string }[]; filters?: { name: string }[];
}
export interface UnstopResponse { data?: { total?: number; data?: UnstopItem[] } }

export function mapUnstop(json: UnstopResponse): Opportunity[] {
  const out: Opportunity[] = [];
  for (const it of json.data?.data ?? []) {
    if (it.regn_open === 0 || it.regn_open === false) continue;
    const filters = (it.filters ?? []).map((f) => f.name);
    const text = `${it.title} ${filters.join(" ")}`;
    const k = kindFromText(text);
    const kind: Opportunity["kind"] = it.type === "hackathons" || k === "hackathon" ? "hackathon"
      : PITCH_RE.test(text) ? (k === "other" || k === "competition" ? "pitch_competition" : k) : "competition";
    const addr = it.address_with_country_logo ?? undefined;
    let prizeUsd: number | undefined;
    let prizeLocal: string | undefined;
    const cash = (it.prizes ?? []).filter((p) => (p.cash ?? 0) > 0);
    if (cash.length) {
      const cur = cash[0].currencyCode ?? "INR";
      const sum = cash.reduce((n, p) => n + (p.cash ?? 0), 0);
      prizeUsd = Math.round(toUsd(sum, cur));
      prizeLocal = `${cur} ${sum.toLocaleString("en-US")}`;
    }
    const region = it.region;
    out.push({
      id: `us_${it.id}`, source: "unstop", kind, title: it.title, organizer: it.organisation?.name, url: it.seo_url ?? (it.public_url ? `https://unstop.com/${it.public_url}` : "https://unstop.com"),
      mode: region === "online" ? "online" : region === "offline" ? "in_person" : region === "hybrid" ? "hybrid" : "unknown",
      locationText: addr?.address, city: addr?.city ?? undefined, state: addr?.state ?? undefined, countryCode: addr?.country?.iso,
      deadlineAt: it.end_date, prizeUsd, prizeText: prizeLocal, isPaid: !!it.isPaid, registrations: it.registerCount,
      themes: filters, flags: it.isPaid ? ["paid"] : [], status: "new",
    });
  }
  return out;
}

export async function fetchUnstop(): Promise<Opportunity[]> {
  const out = new Map<string, Opportunity>();
  let lastError: unknown;
  for (const type of ["hackathons", "competitions"]) {
    try {
      const json = await fetchJson<UnstopResponse>(`https://unstop.com/api/public/opportunity/search-result?opportunity=${type}&page=1&per_page=30&oppstatus=open`);
      for (const o of mapUnstop(json)) out.set(o.id, o);
    } catch (e) { lastError = e; }
  }
  if (!out.size && lastError) throw lastError;
  return [...out.values()];
}
