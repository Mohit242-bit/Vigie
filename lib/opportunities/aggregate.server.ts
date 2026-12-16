// Shared by /api/opportunities and scripts/refresh-demo-cache.ts.
import type { Opportunity } from "@/lib/types";
import demoCache from "@/data/demo/opportunities.cache.json";
import { fetchDevpost } from "./connectors/devpost";
import { fetchDevfolio } from "./connectors/devfolio";
import { fetchUnstop } from "./connectors/unstop";
import { fetchLuma } from "./connectors/luma";
import { normalizeOpportunities } from "./normalize.server";

export type Connector = "devpost" | "devfolio" | "unstop" | "luma";
export interface Warning { connector: Connector; message: string; cachedAt?: string | null }

const memo = new Map<string, { at: number; items: Opportunity[] }>();
const TTL = 30 * 60_000;

async function run(c: Connector, lumaCity: string): Promise<Opportunity[]> {
  const key = c === "luma" ? `luma:${lumaCity}` : c;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.items;
  const items = c === "devpost" ? await fetchDevpost() : c === "devfolio" ? await fetchDevfolio() : c === "unstop" ? await fetchUnstop() : await fetchLuma(lumaCity);
  memo.set(key, { at: Date.now(), items });
  return items;
}

export async function loadOpportunities(connectors: Connector[], lumaCity = "bengaluru") {
  const results = await Promise.allSettled(connectors.map((c) => run(c, lumaCity)));
  const warnings: Warning[] = [];
  const all: Opportunity[] = [];
  const cache = demoCache as { fetchedAt: string | null; items: Opportunity[] };
  results.forEach((r, i) => {
    const c = connectors[i];
    if (r.status === "fulfilled") { all.push(...r.value); return; }
    const fallback = cache.items.filter((o) => o.source === c);
    all.push(...fallback);
    warnings.push({ connector: c, message: r.reason instanceof Error ? r.reason.message : "failed", cachedAt: fallback.length ? cache.fetchedAt : null });
  });
  return { items: normalizeOpportunities(all), warnings, fetchedAt: new Date().toISOString() };
}
