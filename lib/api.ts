// Small helpers shared by route handlers (server only).
/**
 * Client address used for per-visitor budgets and rate limits. A visitor can send any X-Forwarded-For they like, so the FIRST entry
 * is never trusted. Instead:
 *   - on Vercel: x-vercel-forwarded-for (set by the platform itself);
 *   - elsewhere: the LAST x-forwarded-for entry (the one the nearest proxy appended);
 *   - VIGIE_CLIENT_IP_HEADER=<header> overrides this, e.g. cf-connecting-ip behind Cloudflare.
 * With no proxy headers at all (local dev) everyone shares the "unknown" bucket: strict, never exploitable.
 */
export function clientIp(req: Request): string {
  const name = (process.env.VIGIE_CLIENT_IP_HEADER || (process.env.VERCEL ? "x-vercel-forwarded-for" : "x-forwarded-for")).toLowerCase();
  const raw = req.headers.get(name);
  if (!raw) return "unknown";
  const parts = raw.split(",").map((x) => x.trim()).filter(Boolean);
  const v = name === "x-forwarded-for" ? parts[parts.length - 1] : parts[0];
  return v && v.length <= 64 ? v : "unknown";
}

const hits = new Map<string, number[]>();
/** Sliding-window limiter per key. Returns true if allowed. */
export function rateLimit(key: string, max: number, windowMs = 3600_000): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return false; }
  arr.push(now);
  hits.set(key, arr);
  return true;
}

export const jsonError = (error: string, status = 400, extra: Record<string, unknown> = {}) => Response.json({ ok: false, error, ...extra }, { status });

export function cleanDomain(input: string): string | null {
  const h = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h) ? h : null;
}

