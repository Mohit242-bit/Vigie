import { fetchJson } from "@/lib/engine/fetch.server";
import { mapHnThread, type HnItem } from "@/lib/customers/hn";
import { clientIp, jsonError, rateLimit } from "@/lib/api";
import hnCache from "@/data/demo/hn.cache.json";
import type { Account } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

let memo: { at: number; threadId: number; title: string; accounts: Account[] } | null = null;

export async function GET(req: Request) {
  if (!rateLimit(`hn|${clientIp(req)}`, 30)) return jsonError("rate_limited", 429);
  try {
    if (!memo || Date.now() - memo.at > 6 * 3600_000) {
      const search = await fetchJson<{ hits: { objectID: string; title: string }[] }>("https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=10");
      const hit = search.hits.find((h) => /^Ask HN: Who is hiring\?/i.test(h.title));
      if (!hit) throw new Error("no hiring thread found");
      const thread = await fetchJson<HnItem>(`https://hn.algolia.com/api/v1/items/${hit.objectID}`, { timeoutMs: 40_000 });
      memo = { at: Date.now(), threadId: Number(hit.objectID), title: hit.title, accounts: mapHnThread(thread) };
    }
    // The same public thread for everyone: the CDN keeps it (browsers still get next.config's no-store for /api).
    return Response.json({ ok: true, title: memo.title, threadId: memo.threadId, count: memo.accounts.length, accounts: memo.accounts }, { headers: { "CDN-Cache-Control": "max-age=3600, stale-while-revalidate=86400" } });
  } catch (e) {
    const cache = hnCache as { fetchedAt: string | null; items: Account[] };
    return Response.json({ ok: !!cache.items.length, cached: true, cachedAt: cache.fetchedAt, error: e instanceof Error ? e.message : "failed", count: cache.items.length, accounts: cache.items }, { headers: { "CDN-Cache-Control": "max-age=120" } });
  }
}
