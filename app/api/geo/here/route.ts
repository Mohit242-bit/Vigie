export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The visitor's approximate city, from the headers our host (Vercel) adds from the IP address. A first guess for the
 * founder to check, used to rank in-person events; nothing is stored here. Empty when the host adds no such headers.
 */
export async function GET(req: Request) {
  const h = req.headers;
  const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : ""; } catch { return v ?? ""; } };
  const num = (v: string | null) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
  const city = dec(h.get("x-vercel-ip-city")).slice(0, 80);
  const cc = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  const lat = num(h.get("x-vercel-ip-latitude")), lon = num(h.get("x-vercel-ip-longitude"));
  return Response.json(
    { ok: !!city, city, region: dec(h.get("x-vercel-ip-country-region")).slice(0, 20), countryCode: /^[A-Z]{2}$/.test(cc) ? cc : "", lat, lon },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
