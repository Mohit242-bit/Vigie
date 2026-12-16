// Pure helpers for rate-limit handling: parse what providers tell us on a 429 and turn it into a cooldown.
// No I/O here, so every branch is unit-tested (tests/limits.test.ts).

export type LimitScope = "minute" | "day" | "unknown";
export interface LimitInfo { scope: LimitScope; retryAfterMs?: number }

const DAY = 86_400_000;

/** "34s", "1.5s", "7m12.5s", "2h3m", "250ms" → milliseconds. Undefined when no duration is present. */
export function parseDuration(text: string): number | undefined {
  let total = 0, any = false;
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(ms|h|m|s)(?![a-z])/gi)) {
    any = true;
    const n = parseFloat(m[1]);
    const u = m[2].toLowerCase();
    total += u === "h" ? n * 3_600_000 : u === "m" ? n * 60_000 : u === "s" ? n * 1000 : n;
  }
  return any ? Math.round(total) : undefined;
}

/** Retry-After header: delta-seconds or an HTTP date. */
export function parseRetryAfterHeader(v: string | null | undefined, now: number): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  if (Number.isFinite(n)) return n >= 0 ? Math.round(n * 1000) : undefined;
  const t = Date.parse(v);
  return Number.isFinite(t) ? Math.max(0, t - now) : undefined;
}

type HeaderLike = { get(name: string): string | null } | Record<string, string | undefined>;
const header = (h: HeaderLike, name: string): string | null =>
  typeof (h as { get?: unknown }).get === "function" ? (h as { get(n: string): string | null }).get(name) : ((h as Record<string, string | undefined>)[name] ?? null);

/** Work out how long to back off after an HTTP 429 and whether the per-minute or the per-day budget is spent. */
export function classifyRateLimit(headers: HeaderLike, body: string, now: number): LimitInfo {
  const text = body.slice(0, 4000);
  let scope: LimitScope = "unknown";
  if (/per[\s_-]*day|\bRPD\b|\bTPD\b|daily|PerDay|requests per day|tokens per day/i.test(text)) scope = "day";
  else if (/per[\s_-]*minute|\bRPM\b|\bTPM\b|PerMinute|requests per minute|tokens per minute/i.test(text)) scope = "minute";

  let retryAfterMs = parseRetryAfterHeader(header(headers, "retry-after"), now);
  if (retryAfterMs === undefined) {
    const m = /(?:try again in|retry in|retry after|retryDelay"?\s*:\s*"?)\s*([0-9hms. ]+)/i.exec(text);
    if (m) retryAfterMs = parseDuration(m[1]);
  }
  if (retryAfterMs === undefined) {
    // OpenRouter: epoch-ms reset time in a header or in the error metadata
    const raw = header(headers, "x-ratelimit-reset") ?? /"x-ratelimit-reset"\s*:\s*"?(\d{9,13})/i.exec(text)?.[1] ?? null;
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n > 0) {
      const at = n < 1e11 ? n * 1000 : n;
      if (at > now && at - now < 2 * DAY) retryAfterMs = at - now;
    }
  }
  if (retryAfterMs === undefined) {
    // Groq: reset of the request/token budget
    const g = header(headers, "x-ratelimit-reset-requests") ?? header(headers, "x-ratelimit-reset-tokens");
    if (g) retryAfterMs = parseDuration(g);
  }
  if (retryAfterMs !== undefined) retryAfterMs = Math.min(Math.max(retryAfterMs, 500), DAY);
  return { scope, retryAfterMs };
}

export const msToNextUtcMidnight = (now: number) => { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now; };

/**
 * Cooldown after a 429. `strikes` is how many 429s in a row this lane has had (1 = first).
 * A spent DAILY budget never recovers within minutes, even when the provider's generic retry hint says "34s" (Gemini does that),
 * so day-scope cooldowns have a floor that grows with every repeat.
 */
export function cooldownAfter429(info: LimitInfo, strikes: number, now: number): number {
  const n = Math.min(Math.max(strikes, 1), 4) - 1;
  if (info.scope === "day") {
    const floor = [10, 30, 120, 360][n] * 60_000;
    if (info.retryAfterMs !== undefined) return Math.min(Math.max(info.retryAfterMs + 250, floor), DAY);
    return Math.max(Math.min(msToNextUtcMidnight(now), 6 * 3_600_000), floor);
  }
  if (info.retryAfterMs !== undefined) return Math.min(info.retryAfterMs + 250, DAY);
  if (info.scope === "minute") return 65_000;
  return [60_000, 300_000, 1_800_000, 10_800_000][n];
}

/** Conservative token estimate (dense JSON and non-English text tokenize worse than prose, so assume ~3.2 chars per token). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 3.2);

/** Compare model ids by the numbers in them (bigger and newer first): "gemma-4-31b-it" beats "gemma-4-e4b-it". */
export function pickBestId(ids: string[], match: RegExp): string | undefined {
  const nums = (s: string) => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => parseFloat(m[0]));
  const hits = ids.filter((id) => match.test(id));
  hits.sort((a, b) => {
    const x = nums(a), y = nums(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] ?? -1) - (x[i] ?? -1); if (d) return d; }
    return a.localeCompare(b);
  });
  return hits[0];
}
