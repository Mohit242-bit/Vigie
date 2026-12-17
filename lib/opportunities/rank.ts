import type { FounderProfile, Opportunity, OppKind, OppScore } from "@/lib/types";
import presets from "@/data/presets.json";
import tiers from "@/data/lexicons/organizerTiers.json";
import { haversineKm } from "./geo";

const TIER_A = tiers.tierA.map((t) => new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`, "i"));
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const DAY = 86_400_000;

type Weights = { loc: number; fit: number; value: number; urgency: number; quality: number };
export const weightsFor = (goal: FounderProfile["goalPreset"]): Weights =>
  ((presets.weights as Record<string, Weights>)[goal] ?? presets.weights.default) as Weights;

export function distanceKm(o: Opportunity, home: FounderProfile["home"]): number | undefined {
  return o.lat != null && o.lon != null ? haversineKm(home, { lat: o.lat, lon: o.lon }) : undefined;
}

function locScore(o: Opportunity, p: FounderProfile, d?: number): number {
  const online = p.acceptOnline ? presets.onlineLocScore : 0.1;
  if (o.mode === "online") return online;
  let s: number;
  if (d === undefined) s = 0.35 + (o.countryCode && o.countryCode === p.home.countryCode ? 0.1 : 0);
  else if (d <= 30) s = 1.0;
  else if (d <= 150) s = 0.9;
  else if (o.state && norm(o.state) === norm(p.home.state) && o.countryCode === p.home.countryCode) s = 0.8;
  else if (d <= 500) s = 0.6;
  else if (o.countryCode === p.home.countryCode) s = 0.45;
  else s = 0.15;
  return o.mode === "hybrid" ? Math.max(s, online) : s;
}

export function themeOverlap(o: Opportunity, p: Pick<FounderProfile, "sectorTags">): number {
  if (!p.sectorTags.length) return 0;
  const hay = norm(`${o.themes.join(" | ")} | ${o.title}`);
  const expanded = presets.expandedTags as Record<string, string[]>;
  let matched = 0;
  for (const tag of p.sectorTags) {
    const terms = [norm(tag), ...(expanded[norm(tag)] ?? []).map(norm)];
    const hit = terms.some((t) => (t.length <= 3 ? new RegExp(`(^|[^a-z0-9])${t}($|[^a-z0-9])`).test(hay) : hay.includes(t)));
    if (hit) matched++;
  }
  return Math.min(1, matched / p.sectorTags.length);
}

export function urgencyScore(o: Opportunity, now: Date): number {
  const ref = o.deadlineAt ?? o.startAt;
  if (!ref) return 0.3;
  const days = (Date.parse(ref) - now.getTime()) / DAY;
  if (days <= 1) return 0.2;
  if (days <= 7) return 1.0;
  if (days <= 21) return 0.8;
  if (days <= 60) return 0.5;
  return 0.3;
}

export function scoreOpportunity(o: Opportunity, p: FounderProfile, now = new Date()): OppScore {
  const w = weightsFor(p.goalPreset);
  const d = distanceKm(o, p.home);
  const loc = locScore(o, p, d);
  const tw = ((presets.typeWeight as Record<string, Record<OppKind, number>>)[p.goalPreset] ?? presets.typeWeight.raise_money)[o.kind] ?? 0.3;
  const fit = 0.6 * tw + 0.4 * themeOverlap(o, p);
  const investorBoost = /pitch|investor|vc|demo day|jury/i.test(`${o.title} ${o.organizer ?? ""}`) ? 0.2 : 0;
  const value = Math.min(1, Math.min(1, Math.log10(1 + (o.prizeUsd ?? 0)) / 5) + investorBoost);
  const urgency = urgencyScore(o, now);
  const hay = `${o.organizer ?? ""} ${o.title}`;
  const quality = TIER_A.some((re) => re.test(hay)) ? 1.0 : 0.4 + 0.6 * Math.min(1, Math.log10(1 + (o.registrations ?? 0)) / 4);
  const costPenalty = o.isPaid || o.flags.includes("paid") ? 0.1 : 0;
  const total = w.loc * loc + w.fit * fit + w.value * value + w.urgency * urgency + w.quality * quality - costPenalty;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { total: r(total), loc: r(loc), fit: r(fit), value: r(value), urgency: r(urgency), quality: r(quality), costPenalty, distanceKm: d !== undefined ? Math.round(d) : undefined };
}

/** Score + sort. Ties: sooner deadline, then id (deterministic). */
export function rankOpportunities(items: Opportunity[], p: FounderProfile, now = new Date()): Opportunity[] {
  return items
    .map((o) => ({ ...o, score: scoreOpportunity(o, p, now) }))
    .sort((a, b) =>
      b.score!.total - a.score!.total ||
      (Date.parse(a.deadlineAt ?? "9999") || Infinity) - (Date.parse(b.deadlineAt ?? "9999") || Infinity) ||
      a.id.localeCompare(b.id));
}

/** Top-5 undecided items with a score >= needsYouMinScore (roadmap §7.4). */
export function pickNeedsYou(ranked: Opportunity[], decidedIds: Set<string>, max = 5): Opportunity[] {
  return ranked.filter((o) => o.status !== "rule_rejected" && !decidedIds.has(o.id) && (o.score?.total ?? 0) >= presets.needsYouMinScore).slice(0, max);
}
