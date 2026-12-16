import type { Change, Hypothesis, Tripwire, TripwireType } from "@/lib/types";
import type { TripwireSpecT } from "@/lib/llm/schemas";
import { addedLines } from "@/lib/engine/diff";

const JOB_FUNCTIONS = ["sales", "enterprise", "marketing", "engineering", "ai", "security", "support", "leadership"];
const DAY = 86_400_000;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Params = Record<string, string | number>;

/** Validate + normalise a tripwire spec (roadmap §6.4/§6.6). Returns null if unusable. */
export function validateTripwire(spec: { type: string; params: Params; windowDays: number; description: string }): TripwireSpecT | null {
  const p = spec.params ?? {};
  const base = { windowDays: Math.min(120, Math.max(7, Math.round(spec.windowDays || 30))), description: (spec.description || "").slice(0, 200) || "Watching for a related change" };
  switch (spec.type as TripwireType) {
    case "price_change": {
      const direction = ["up", "down", "any"].includes(String(p.direction)) ? String(p.direction) : "any";
      const params: Params = { direction };
      if (p.minPct != null && Number.isFinite(Number(p.minPct)) && Number(p.minPct) >= 0) params.minPct = Number(p.minPct);
      return { type: "price_change", params, ...base };
    }
    case "plan_change": {
      const change = ["added", "removed", "any"].includes(String(p.change)) ? String(p.change) : "any";
      return { type: "plan_change", params: { change }, ...base };
    }
    case "job_signal": {
      const fn = String(p.function ?? "").toLowerCase();
      if (!JOB_FUNCTIONS.includes(fn)) return null;
      const minCount = Math.max(1, Math.round(Number(p.minCount ?? 2)) || 2);
      const params: Params = { function: fn, minCount };
      if (typeof p.country === "string" && p.country) params.country = p.country.toUpperCase();
      return { type: "job_signal", params, ...base };
    }
    case "keyword": {
      const terms = String(p.pattern ?? "").split("|").map((t) => t.trim()).filter((t) => t.length >= 2).slice(0, 12);
      if (!terms.length) return null;
      const params: Params = { pattern: terms.join("|") };
      if (typeof p.sourceType === "string") params.sourceType = p.sourceType;
      return { type: "keyword", params, ...base };
    }
    case "page_revert": return { type: "page_revert", params: {}, ...base };
    case "manual": {
      const q = String(p.question ?? "").trim().slice(0, 200);
      return { type: "manual", params: { question: q || "What would convince you this is true?" }, ...base };
    }
    default: return null;
  }
}

const overlap = (a: string[], b: string[]) => {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  return a.filter((x) => sb.has(x)).length / Math.max(a.length, b.length);
};
const flat = (c: Change, side: "before" | "after") => c.hunks.flatMap((h) => h[side]);

function keywordRe(pattern: string): RegExp {
  return new RegExp("\\b(?:" + pattern.split("|").map((t) => esc(t.trim())).filter(Boolean).join("|") + ")\\b", "i");
}

export interface EvalResult { fired: { tripwireId: string; changeId: string }[]; expired: string[] }

/**
 * Evaluate armed tripwires.
 * `rivalChanges` = every change of that rival that has been *delivered so far* (replay must never pass future weeks).
 * `origins` maps hypothesisId → the change that spawned it (needed for page_revert).
 */
export function evaluateTripwires(armed: Tripwire[], rivalChanges: Change[], now: Date, origins: Map<string, Change> = new Map()): EvalResult {
  const fired: EvalResult["fired"] = [];
  const expired: string[] = [];
  for (const t of armed) {
    if (t.status !== "armed") continue;
    const start = Date.parse(t.createdAt);
    const end = start + t.windowDays * DAY;
    const origin = origins.get(t.hypothesisId);
    const eligible = rivalChanges
      .filter((c) => c.rivalId === t.rivalId && c.id !== origin?.id && Date.parse(c.toAt) > start && Date.parse(c.toAt) <= end && c.status !== "rule_rejected")
      .sort((a, b) => a.toAt.localeCompare(b.toAt));
    let hit: string | undefined;
    const p = t.params;
    switch (t.type) {
      case "price_change": {
        const dir = String(p.direction ?? "any");
        const minPct = Number(p.minPct ?? 1);
        hit = eligible.find((c) => c.signals.priceChanges.some((pc) => {
          if (pc.kind !== "changed" || !pc.from || !pc.to) return false;
          const up = pc.to.amount > pc.from.amount;
          const pct = Math.abs(pc.pct ?? 100);
          return (dir === "any" || (dir === "up") === up) && pct >= minPct;
        }))?.id;
        break;
      }
      case "plan_change": {
        const want = String(p.change ?? "any");
        hit = eligible.find((c) => c.signals.priceChanges.some((pc) => (pc.kind === "added" || pc.kind === "removed") && (want === "any" || pc.kind === want)))?.id;
        break;
      }
      case "job_signal": {
        const fn = String(p.function);
        const need = Number(p.minCount ?? 2);
        const country = p.country ? String(p.country) : undefined;
        let sum = 0;
        for (const c of eligible) {
          const jd = c.signals.jobDelta;
          if (!jd) continue;
          sum += country ? jd.added.filter((j) => j.function === fn && j.country === country).length : (jd.byFunction[fn] ?? 0);
          if (sum >= need) { hit = c.id; break; }
        }
        break;
      }
      case "keyword": {
        const re = keywordRe(String(p.pattern ?? ""));
        const st = p.sourceType ? String(p.sourceType) : undefined;
        hit = eligible.find((c) => (!st || c.sourceType === st) && re.test(c.hunks.flatMap(addedLines).join("\n")))?.id;
        break;
      }
      case "page_revert": {
        if (!origin) break;
        const ob = flat(origin, "before"), oa = flat(origin, "after");
        hit = eligible.find((c) => c.sourceId === origin.sourceId && (ob.length ? overlap(flat(c, "after"), ob) >= 0.8 : overlap(flat(c, "before"), oa) >= 0.8))?.id;
        break;
      }
      case "manual": break;
    }
    if (hit) fired.push({ tripwireId: t.id, changeId: hit });
    else if (now.getTime() > end) expired.push(t.id);
  }
  return { fired, expired };
}

export type HypothesisStatus = "open" | "supported" | "weakened" | "expired";
export function hypothesisStatus(h: Hypothesis, siblings: Hypothesis[]): HypothesisStatus {
  const own = h.tripwires;
  if (own.some((t) => t.status === "fired")) return "supported";
  const siblingSupported = siblings.some((s) => s.id !== h.id && s.tripwires.some((t) => t.status === "fired"));
  const allExpired = own.length > 0 && own.every((t) => t.status === "expired");
  if (siblingSupported) return "weakened";
  if (allExpired) return "expired";
  return "open";
}
