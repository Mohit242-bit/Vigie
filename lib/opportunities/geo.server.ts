// Location resolution from GeoNames cities15000 (CC BY 4.0). Server only (loads a ~2 MB JSON).
import citiesJson from "@/data/geo/cities.json";
import countriesJson from "@/data/geo/countries.json";
import aliasesJson from "@/data/geo/aliases.json";
import { levenshtein } from "@/lib/engine/prescore";

export interface City { n: string; a: string; alt: string[]; c: string; s: string; la: number; lo: number; p: number }
export interface ResolvedLocation {
  mode?: "online";
  city?: string; state?: string; countryCode?: string; lat?: number; lon?: number;
  confidence: "city" | "state" | "country" | "none";
}
const CITIES = citiesJson as unknown as City[];
const COUNTRIES = countriesJson as Record<string, string>;
const CITY_ALIASES = aliasesJson.cities as Record<string, string>;

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

let byName: Map<string, City[]> | null = null;
let states: { norm: string; state: string; cc: string; city: City }[] | null = null;

function index() {
  if (byName) return;
  byName = new Map();
  const seenState = new Map<string, City>();
  for (const c of CITIES) { // CITIES sorted by population desc
    for (const k of new Set([norm(c.n), norm(c.a), ...c.alt.map(norm)])) {
      if (!k) continue;
      const arr = byName.get(k) ?? [];
      arr.push(c);
      byName.set(k, arr);
    }
    const sk = `${c.c}|${c.s}`;
    if (c.s && !seenState.has(sk)) seenState.set(sk, c);
  }
  states = [...seenState.values()].map((city) => ({ norm: norm(city.s), state: city.s, cc: city.c, city }));
}

function pickCountry(tokens: string[], hint?: string): string | undefined {
  for (const t of [...tokens].reverse()) {
    const cc = COUNTRIES[t.toLowerCase().trim()] ?? COUNTRIES[norm(t)];
    if (cc) return cc;
  }
  if (hint) return hint.toUpperCase();
  return undefined;
}

export function resolveLocation(text: string, hint?: { countryCode?: string; state?: string }): ResolvedLocation {
  index();
  if (!text || /\b(online|virtual|remote|worldwide|global)\b/i.test(text)) return { mode: "online", confidence: "none" };
  const tokens = text.split(/,|\||\/| - /).map((t) => t.trim()).filter(Boolean);
  const cc = pickCountry(tokens, hint?.countryCode);
  // 1) city: left to right, exact match (aliases resolved), highest population in the country
  for (const t of tokens) {
    let k = norm(t);
    if (CITY_ALIASES[k]) k = norm(CITY_ALIASES[k]);
    const cands = (byName!.get(k) ?? []).filter((c) => !cc || c.c === cc);
    if (cands.length) {
      const best = hint?.state ? cands.find((c) => norm(c.s) === norm(hint.state!)) ?? cands[0] : cands[0];
      return { city: best.n, state: best.s, countryCode: best.c, lat: best.la, lon: best.lo, confidence: "city" };
    }
  }
  // 2) state: exact or fuzzy (Levenshtein <= 2 for typos like "Maharshtra")
  for (const t of [...tokens, hint?.state ?? ""].filter(Boolean)) {
    const k = norm(t);
    if (k.length < 4) continue;
    const pool = states!.filter((s) => !cc || s.cc === cc);
    const hit = pool.find((s) => s.norm === k) ?? (k.length >= 6 ? pool.find((s) => levenshtein(s.norm, k) <= 2) : undefined);
    if (hit) return { state: hit.state, countryCode: hit.cc, lat: hit.city.la, lon: hit.city.lo, confidence: "state" };
  }
  if (cc) return { countryCode: cc, confidence: "country" };
  return { confidence: "none" };
}

/** Top cities of a country for the location picker. */
export function citiesFor(cc: string, limit = 500) {
  return CITIES.filter((c) => c.c === cc.toUpperCase()).slice(0, limit).map((c) => ({ name: c.n, state: c.s, lat: c.la, lon: c.lo }));
}
