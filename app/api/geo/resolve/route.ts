import { resolveLocation } from "@/lib/opportunities/geo.server";
import { jsonError } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").slice(0, 200);
  if (!q) return jsonError("missing_q");
  const cc = u.searchParams.get("cc") ?? undefined;
  return Response.json({ ok: true, ...resolveLocation(q, { countryCode: cc && /^[A-Za-z]{2}$/.test(cc) ? cc : undefined }) });
}
