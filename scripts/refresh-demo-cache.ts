// Refreshes the committed fallback caches used when a live source is down: npm run demo:refresh
import fs from "node:fs";
import { loadOpportunities } from "@/lib/opportunities/aggregate.server";
import { fetchJson } from "@/lib/engine/fetch.server";
import { mapHnThread, type HnItem } from "@/lib/customers/hn";

async function main() {
  const r = await loadOpportunities(["devpost", "devfolio", "unstop", "luma"], "bengaluru");
  if (r.warnings.length) console.log("warnings:", r.warnings.map((w) => `${w.connector}: ${w.message}`).join("; "));
  const items = r.items.slice(0, 150);
  if (items.length) {
    fs.writeFileSync("data/demo/opportunities.cache.json", JSON.stringify({ fetchedAt: new Date().toISOString(), items }));
    console.log(`opportunities.cache.json: ${items.length} items`);
  }
  const s = await fetchJson<{ hits: { objectID: string; title: string }[] }>("https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=10");
  const hit = s.hits.find((h) => /^Ask HN: Who is hiring\?/i.test(h.title));
  if (hit) {
    const accounts = mapHnThread(await fetchJson<HnItem>(`https://hn.algolia.com/api/v1/items/${hit.objectID}`, { timeoutMs: 40_000 })).slice(0, 80);
    fs.writeFileSync("data/demo/hn.cache.json", JSON.stringify({ fetchedAt: new Date().toISOString(), items: accounts }));
    console.log(`hn.cache.json: ${accounts.length} accounts (${hit.title})`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
