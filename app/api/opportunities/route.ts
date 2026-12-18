import { loadOpportunities, type Connector } from "@/lib/opportunities/aggregate.server";
import { clientIp, jsonError, rateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const ALL: Connector[] = ["devpost", "devfolio", "unstop", "luma"];

export async function GET(req: Request) {
  if (!rateLimit(`opps|${clientIp(req)}`, 60)) return jsonError("rate_limited", 429);
  const u = new URL(req.url);
  const requested = (u.searchParams.get("connectors") ?? ALL.join(",")).split(",").filter((c): c is Connector => (ALL as string[]).includes(c));
  const lumaCity = u.searchParams.get("lumaCity") ?? "bengaluru";
  if (!/^[a-z-]{2,30}$/.test(lumaCity)) return jsonError("invalid_luma_city");
  // Nine seconds per listing, then its saved copy: a slow site must not hold a founder's first look.
  const r = await loadOpportunities(requested.length ? requested : ALL, lumaCity, 9_000);
  // Public listings, the same for everyone asking about this city: the CDN keeps the answer, so the next founder waits for nothing.
  // CDN-Cache-Control reaches only the CDN; browsers still get next.config's no-store for /api.
  const cdn = r.warnings.length ? "max-age=60" : "max-age=900, stale-while-revalidate=86400";
  return Response.json({ ok: true, ...r }, { headers: { "CDN-Cache-Control": cdn } });
}
