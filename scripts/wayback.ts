// Wayback Machine helpers shared by build-replay.ts (CDX listing + cached raw downloads).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const CACHE = process.env.WAYBACK_CACHE ?? path.join(process.cwd(), ".cache/wayback");
const UA = "VigieReplayBuilder/0.1 (hackathon research; polite, cached, 1 request per 1.5s)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const sha1 = (s: string) => crypto.createHash("sha1").update(s).digest("hex");

export interface Capture { timestamp: string; original: string; digest: string }

export class WaybackBlocked extends Error {}

/** GET with backoff on 5xx/timeouts. A 429 means Wayback's abuse protection flagged us: stop instead of hammering it. */
async function getWithRetry(url: string, attempts = 4): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
      if (r.status === 429) throw new WaybackBlocked("Wayback returned 429 (rate limit / abuse protection)");
      if (r.status >= 500) throw new Error(`HTTP ${r.status}`);
      return r;
    } catch (e) {
      if (e instanceof WaybackBlocked) throw e;
      last = e;
      await sleep([3000, 10000, 30000, 60000][i] ?? 60000);
    }
  }
  throw last;
}

export async function listCaptures(url: string, from: string, to: string, id: string): Promise<Capture[]> {
  fs.mkdirSync(CACHE, { recursive: true });
  const f = path.join(CACHE, `cdx-${id}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const q = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url)}&from=${from}&to=${to}&output=json&fl=timestamp,original,statuscode,digest&filter=statuscode:200&collapse=digest`;
  const r = await getWithRetry(q);
  const rows = (await r.json()) as string[][];
  const caps = rows.slice(1).map(([timestamp, original, , digest]) => ({ timestamp, original, digest }));
  fs.writeFileSync(f, JSON.stringify(caps));
  return caps;
}

/** First capture per UTC day; if more than `max`, sample evenly but keep the first and last. */
export function downsample(caps: Capture[], max: number): Capture[] {
  const perDay = new Map<string, Capture>();
  for (const c of [...caps].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
    const d = c.timestamp.slice(0, 8);
    if (!perDay.has(d)) perDay.set(d, c);
  }
  const days = [...perDay.values()];
  if (days.length <= max) return days;
  const out: Capture[] = [];
  for (let i = 0; i < max; i++) out.push(days[Math.round((i * (days.length - 1)) / (max - 1))]);
  return [...new Map(out.map((c) => [c.timestamp, c])).values()];
}

/** Download the raw archived page (id_ suffix = original bytes, no Wayback toolbar). Cached on disk. */
export async function fetchRaw(c: Capture): Promise<{ html: string | null; fromCache: boolean }> {
  fs.mkdirSync(CACHE, { recursive: true });
  const f = path.join(CACHE, `${sha1(c.original + c.timestamp)}.html`);
  if (fs.existsSync(f)) return { html: fs.readFileSync(f, "utf8"), fromCache: true };
  const r = await getWithRetry(`https://web.archive.org/web/${c.timestamp}id_/${c.original}`);
  if (!r.ok) {
    fs.writeFileSync(f + ".err", String(r.status));
    return { html: null, fromCache: false };
  }
  const html = await r.text();
  fs.writeFileSync(f, html);
  await sleep(Math.max(2000, Number(process.env.WAYBACK_DELAY_MS ?? 2000))); // never faster than one download per 2 s
  return { html, fromCache: false };
}

export function readCached(c: Capture): string | null {
  const f = path.join(CACHE, `${sha1(c.original + c.timestamp)}.html`);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
}
