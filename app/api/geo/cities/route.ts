import { citiesFor } from "@/lib/opportunities/geo.server";
import { jsonError } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cc = new URL(req.url).searchParams.get("cc") ?? "";
  if (!/^[A-Za-z]{2}$/.test(cc)) return jsonError("invalid_cc");
  return Response.json({ ok: true, cities: citiesFor(cc, 500) }, { headers: { "Cache-Control": "public, max-age=86400" } });
}
