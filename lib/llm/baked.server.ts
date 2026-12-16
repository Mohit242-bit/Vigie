// Pre-baked model outputs for the canned demo workspace (data/demo/llm-cache.json, written by scripts/bake-demo-cache.ts).
// Looking an answer up costs nothing, so the demo path never touches a rate limit. Entries are real model outputs: they keep the
// provider and model that produced them, and the UI shows them as cached.
import file from "@/data/demo/llm-cache.json";

export interface BakedEntry {
  data: unknown;
  meta: { provider: string; model: string; tokensIn: number; tokensOut: number };
  bakedAt?: string;
}
let entries: Record<string, BakedEntry> = (file as { entries?: Record<string, BakedEntry> }).entries ?? {};

export const bakedLookup = (hash: string): BakedEntry | undefined => entries[hash];
export const bakedCount = () => Object.keys(entries).length;
/** tests only */
export function __setBaked(next: Record<string, BakedEntry>) { entries = next; }
