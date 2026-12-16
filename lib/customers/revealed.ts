import type { Rubric } from "@/lib/types";

export interface Lift { attr: string; nWith: number; acceptRateWith: number; baseRate: number; lift: number }

/**
 * Stated vs revealed preferences (roadmap §8.4).
 * Guard: needs >= 8 decided items with >= 3 accepts and >= 3 rejects, else returns [].
 * lift = acceptRateWith / baseRate; only attributes with nWith >= minN are reported.
 */
export function revealedPreferences<T extends { id: string }>(items: T[], decisions: Map<string, "accept" | "reject">, attributesOf: (t: T) => string[], minN = 3): Lift[] {
  const decided = items.filter((i) => decisions.has(i.id));
  const accepts = decided.filter((i) => decisions.get(i.id) === "accept").length;
  const rejects = decided.length - accepts;
  if (decided.length < 8 || accepts < 3 || rejects < 3) return [];
  const baseRate = accepts / decided.length;
  const counts = new Map<string, { n: number; acc: number }>();
  for (const i of decided) for (const a of new Set(attributesOf(i))) {
    const c = counts.get(a) ?? { n: 0, acc: 0 };
    c.n++; if (decisions.get(i.id) === "accept") c.acc++;
    counts.set(a, c);
  }
  return [...counts.entries()].filter(([, c]) => c.n >= minN)
    .map(([attr, c]) => ({ attr, nWith: c.n, acceptRateWith: c.acc / c.n, baseRate, lift: Math.round((c.acc / c.n / baseRate) * 100) / 100 }))
    .sort((a, b) => Math.abs(Math.log(b.lift || 0.01)) - Math.abs(Math.log(a.lift || 0.01)));
}

export const CANDIDATE_VOCAB = ["fintech", "healthtech", "edtech", "e-commerce", "saas", "marketplace", "ai", "devtools", "security", "data", "remote", "onsite", "hybrid", "seed", "series a", "series b", "enterprise", "startup"];
export function vocabAttributes(text: string): string[] {
  const t = text.toLowerCase();
  const found = CANDIDATE_VOCAB.filter((v) => new RegExp(`(^|[^a-z0-9])${v.replace(/[-]/g, "[- ]?")}($|[^a-z0-9])`).test(t));
  const size = t.match(/team of (\d+)/);
  if (size) found.push(Number(size[1]) <= 10 ? "team ≤10" : Number(size[1]) <= 50 ? "team 11–50" : "team 50+");
  return found;
}

export interface Suggestion { kind: "raise" | "lower" | "add"; attr: string; label: string; from?: number; to?: number; lift: number; nWith: number }
/** Weight tweaks the founder can approve or decline (H6). raise when lift >= 1.5, lower when <= 0.67, add unstated attrs when lift >= 2 and n >= 3. */
export function suggestRubricChanges(lifts: Lift[], rubric: Rubric): Suggestion[] {
  const out: Suggestion[] = [];
  for (const l of lifts) {
    const hit = rubric.attributes.find((a) => a.kind === "positive" && (a.key === l.attr || a.keywords.map((k) => k.toLowerCase()).includes(l.attr.toLowerCase())));
    if (hit && l.lift >= 1.5 && hit.weight < 5) out.push({ kind: "raise", attr: hit.key, label: hit.label, from: hit.weight, to: hit.weight + 1, lift: l.lift, nWith: l.nWith });
    else if (hit && l.lift <= 0.67 && hit.weight > 1) out.push({ kind: "lower", attr: hit.key, label: hit.label, from: hit.weight, to: hit.weight - 1, lift: l.lift, nWith: l.nWith });
    else if (!hit && l.lift >= 2 && l.nWith >= 3) out.push({ kind: "add", attr: l.attr, label: l.attr, to: 3, lift: l.lift, nWith: l.nWith });
  }
  return out;
}

export function applySuggestion(r: Rubric, s: Suggestion): Rubric {
  const attributes = s.kind === "add"
    ? [...r.attributes, { key: s.attr.replace(/[^a-z0-9]+/g, "_"), label: s.label, keywords: [s.attr], weight: s.to ?? 3, kind: "positive" as const }]
    : r.attributes.map((a) => (a.key === s.attr ? { ...a, weight: s.to ?? a.weight } : a));
  return { attributes, updatedAt: new Date().toISOString(), version: r.version + 1 };
}
