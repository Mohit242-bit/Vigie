import library from "@/data/hypothesisLibrary.json";
import type { ChangeCategory, PriceChange } from "@/lib/types";
import type { TripwireSpecT } from "@/lib/llm/schemas";

export interface LibraryHypothesis { label: string; explanation: string; tripwires: TripwireSpecT[] }
type Lib = Record<string, { label: string; explanation: string; tripwires: { type: string; params: Record<string, string | number>; windowDays: number; description: string }[] }[]>;

/** Category → library key (roadmap §6.5). */
export function libraryKey(category: ChangeCategory, priceChanges: PriceChange[] = []): string {
  const real = priceChanges.filter((p) => p.kind === "changed" && p.pct != null);
  const up = real.some((p) => (p.pct ?? 0) > 0);
  const down = real.some((p) => (p.pct ?? 0) < 0) || priceChanges.some((p) => p.kind === "added" && p.to?.amount === 0);
  switch (category) {
    case "pricing": return down && !up ? "pricing_down" : "pricing_up";
    case "packaging": return down && !up ? "pricing_down" : "pricing_up";
    case "feature": case "hiring": case "positioning": return category;
    default: return "other";
  }
}

export function libraryHypotheses(key: string, icpTerms: string): LibraryHypothesis[] {
  const items = (library as Lib)[key] ?? (library as Lib).other;
  const terms = icpTerms || "software|startup";
  return items.map((h) => ({
    label: h.label,
    explanation: h.explanation,
    tripwires: h.tripwires.map((t) => ({
      type: t.type as TripwireSpecT["type"],
      params: Object.fromEntries(Object.entries(t.params).map(([k, v]) => [k, typeof v === "string" ? v.replace("{icpTerms}", terms) : v])),
      windowDays: t.windowDays,
      description: t.description,
    })),
  }));
}

/** Founder sector tags + ICP keywords → "a|b|c" (max 5 plain terms). */
export function buildIcpTerms(sectorTags: string[], icpText: string): string {
  const stop = new Set(["with", "that", "have", "from", "and", "the", "for", "use", "uses", "ship", "weekly", "software", "companies", "company", "team", "teams", "engineers", "seed-stage", "stage", "remote-friendly", "dedicated"]);
  const words = (icpText.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []).filter((w) => !stop.has(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
  return [...new Set([...sectorTags.map((t) => t.toLowerCase()), ...top])].filter((t) => t.length >= 2 && !/[|]/.test(t)).slice(0, 5).join("|");
}
