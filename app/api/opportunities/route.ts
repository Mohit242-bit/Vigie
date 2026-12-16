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
  const r = await loadOpportunities(requested.length ? requested : ALL, lumaCity);
  return Response.json({ ok: true, ...r });
}
