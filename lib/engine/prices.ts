import type { PriceChange, PricePoint } from "@/lib/types";
import planWords from "@/data/lexicons/planWords.json";

// currency before amount: $20, US$20, €16, ₹1,49,999, Rs. 999, INR 999, USD 20
// (?<![A-Za-z]) stops "hours 20" from being read as "Rs 20"
export const PRE_RE = /(?<![A-Za-z])(US\$|\$|€|£|₹|Rs\.?|INR|EUR|USD|GBP)\s?(\d[\d,]*(?:\.\d{1,2})?)/gi;
// amount before currency: 16 €, 16,50 €, 1 499 €, 1.499 €, 20 $
export const POST_RE = /(\d[\d.,]*(?: \d{3})*(?:,\d{1,2})?)\s?(€|\$|£|₹|EUR|USD|GBP|INR)(?![A-Za-z])/gi;
export const PERIOD_RE = /(\/|per|par)\s*(user|seat|member|utilisateur)?\s*(\/|per|par)?\s*(mo|month|monthly|mois|yr|year|annually|annum|an)\b/i;
export const PER_SEAT_RE = /(per|par|\/)\s*(user|seat|member|utilisateur)/i;

const PLAN_SET = new Set(planWords.words);

export function normCurrency(c: string): string {
  const s = c.toLowerCase().replace(/\.$/, "");
  if (s === "$" || s === "us$" || s === "usd") return "USD";
  if (s === "€" || s === "eur") return "EUR";
  if (s === "£" || s === "gbp") return "GBP";
  return "INR"; // ₹, rs, inr
}

export function parseAmount(raw: string, currency: string): number {
  let s = raw.replace(/ /g, "");
  const hasDot = s.includes(".");
  const hasComma = s.includes(",");
  if (hasDot && hasComma) {
    const dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const other = dec === "." ? "," : ".";
    s = s.split(other).join("").replace(",", ".");
  } else if (hasComma) {
    const parts = s.split(",");
    s = parts.length === 2 && /^\d{2}$/.test(parts[1]) ? parts.join(".") : parts.join("");
  } else if (hasDot) {
    const parts = s.split(".");
    if (parts.length === 2 && /^\d{3}$/.test(parts[1]) && /€|eur/i.test(currency)) s = parts.join("");
  }
  return parseFloat(s);
}

interface RawMatch { index: number; end: number; currency: string; amount: number }

function matchesInLine(line: string): RawMatch[] {
  const out: RawMatch[] = [];
  let rest = line;
  for (const m of line.matchAll(PRE_RE)) {
    out.push({ index: m.index!, end: m.index! + m[0].length, currency: normCurrency(m[1]), amount: parseAmount(m[2], m[1]) });
    rest = rest.slice(0, m.index!) + " ".repeat(m[0].length) + rest.slice(m.index! + m[0].length);
  }
  for (const m of rest.matchAll(POST_RE)) {
    out.push({ index: m.index!, end: m.index! + m[0].length, currency: normCurrency(m[2]), amount: parseAmount(m[1], m[2]) });
  }
  return out.filter((m) => Number.isFinite(m.amount)).sort((a, b) => a.index - b.index);
}

function isPlanLine(line: string): boolean {
  const words = line.trim().split(/\s+/);
  if (words.length > 4) return false;
  if (/\b(everything|includes?|in|and|with|for|to|of|all|get|up)\b/i.test(line)) return false; // feature text, not a plan name
  return words.some((w) => PLAN_SET.has(w.toLowerCase().replace(/[^a-z]/g, "")));
}
const cleanPlan = (s: string) => s.replace(/[^\p{L}\p{N} +-]/gu, " ").replace(/\s+/g, " ").trim();
const CUSTOM_RE = /^(contact (sales|us)|custom|talk to sales|let'?s talk|get in touch)/i;

export function extractPricePoints(lines: string[]): PricePoint[] {
  const points: PricePoint[] = [];
  let lastPlan = "(unlabelled)";
  const planFor = (i: number, before: string): string => {
    const same = cleanPlan(before);
    if (same && isPlanLine(same)) return same;
    for (let k = i - 1; k >= Math.max(0, i - 6); k--) if (isPlanLine(lines[k])) return cleanPlan(lines[k]);
    return lastPlan;
  };
  lines.forEach((line, i) => {
    if (isPlanLine(line) && !matchesInLine(line).length) lastPlan = cleanPlan(line);
    const ms = matchesInLine(line);
    for (const m of ms) {
      const plan = planFor(i, line.slice(0, m.index));
      let tail = line.slice(m.end);
      for (let k = i + 1; k <= i + 2 && k < lines.length; k++) if (/^\s*(\/|per |par )/i.test(lines[k])) tail += " " + lines[k];
      const pm = tail.match(PERIOD_RE);
      const period: PricePoint["period"] = pm
        ? /^(yr|year|annually|annum|an)$/i.test(pm[4]) ? "year" : "month"
        : "unknown";
      points.push({ plan, amount: m.amount, currency: m.currency, period, perSeat: PER_SEAT_RE.test(tail), rawLine: line });
    }
    if (!ms.length) {
      const t = line.trim();
      if (/^free$/i.test(t)) points.push({ plan: "free", amount: 0, currency: "USD", period: "unknown", perSeat: false, rawLine: line });
      else if (CUSTOM_RE.test(t) && t.split(/\s+/).length <= 4) {
        points.push({ plan: planFor(i, ""), amount: -1, currency: "USD", period: "unknown", perSeat: false, rawLine: line });
      }
    }
  });
  return points;
}

const keyOf = (p: PricePoint) => `${p.plan.toLowerCase()}|${p.period}`;
function byKey(points: PricePoint[]): Map<string, PricePoint> {
  const m = new Map<string, PricePoint>();
  for (const p of points) if (!m.has(keyOf(p))) m.set(keyOf(p), p);
  return m;
}

export function diffPrices(prev: PricePoint[], next: PricePoint[]): PriceChange[] {
  const a = byKey(prev);
  const b = byKey(next);
  const changes: PriceChange[] = [];
  let common = 0;
  let currencySwaps = 0;
  for (const [k, from] of a) {
    const to = b.get(k);
    if (!to) { changes.push({ plan: from.plan, from, kind: "removed" }); continue; }
    // Only real prices carry a currency: "Free" ($0) and "Contact sales" (-1) never count towards a currency swap.
    const priced = from.amount > 0 && to.amount > 0;
    if (priced) common++;
    if (priced && from.currency !== to.currency) { currencySwaps++; continue; }
    if (from.amount !== to.amount) {
      const pct = from.amount > 0 && to.amount >= 0 ? Math.round(((to.amount - from.amount) / from.amount) * 1000) / 10 : undefined;
      changes.push({ plan: to.plan, from, to, pct, kind: "changed" });
    }
  }
  for (const [k, to] of b) if (!a.has(k)) changes.push({ plan: to.plan, to, kind: "added" });
  // Crawler locale artifact: every shared plan changed currency at once.
  if (common > 0 && currencySwaps === common) return [{ plan: "*", kind: "currency_variant" }];
  return changes;
}
