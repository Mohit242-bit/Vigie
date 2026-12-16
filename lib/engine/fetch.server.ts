// SSRF-safe, polite fetch (roadmap §5.1). Server only. All user-supplied URLs MUST go through safeFetch().
import dns from "node:dns/promises";
import ipaddr from "ipaddr.js";
import robotsParser from "robots-parser";

export interface SafeFetchOpts { maxBytes?: number; timeoutMs?: number; accept?: string; respectRobots?: boolean; headers?: Record<string, string> }
export interface SafeFetchResult { ok: boolean; status: number; finalUrl: string; contentType: string; body: string; truncated?: boolean; error?: string }

const UA = () => process.env.VIGIE_USER_AGENT || "VigieBot/0.1 (+https://github.com/Mohit242-bit/Vigie)";

export function isPublicIp(addr: string): boolean {
  try {
    const parsed = ipaddr.process(addr); // converts IPv4-mapped IPv6 to IPv4
    const range = parsed.range();
    if (range === "unicast") return true;
    // DNS64/NAT64 (64:ff9b::/96) and 6to4 (2002::/16) embed an IPv4 address: allow only if that address is public.
    if (parsed.kind() === "ipv6" && (range === "rfc6052" || range === "6to4")) {
      const b = (parsed as ipaddr.IPv6).toByteArray();
      const v4 = range === "rfc6052" ? b.slice(12, 16) : b.slice(2, 6);
      return isPublicIp(v4.join("."));
    }
    return false;
  } catch {
    return false;
  }
}

export async function assertPublicHost(host: string): Promise<void> {
  const h = host.replace(/^\[|\]$/g, "");
  if (ipaddr.isValid(h)) {
    if (!isPublicIp(h)) throw new Error("private_address");
    return;
  }
  if (/^localhost$|\.localhost$|\.local$|\.internal$/i.test(h)) throw new Error("private_address");
  const addrs = await dns.lookup(h, { all: true });
  if (!addrs.length || addrs.some((a) => !isPublicIp(a.address))) throw new Error("private_address");
}

function checkUrl(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad_protocol");
  if (u.port && u.port !== "80" && u.port !== "443") throw new Error("bad_port");
  if (u.username || u.password) throw new Error("credentials_in_url");
}

// ---- per-host politeness: max 2 concurrent, >=500ms between starts ----
const hostState = new Map<string, { active: number; last: number; queue: (() => void)[] }>();
async function acquire(host: string): Promise<() => void> {
  const st = hostState.get(host) ?? { active: 0, last: 0, queue: [] };
  hostState.set(host, st);
  await new Promise<void>((resolve) => {
    const tryStart = () => {
      if (st.active >= 2) { st.queue.push(tryStart); return; }
      const wait = Math.max(0, st.last + 500 - Date.now());
      st.active++;
      st.last = Date.now() + wait;
      setTimeout(resolve, wait);
    };
    tryStart();
  });
  return () => { st.active--; st.queue.shift()?.(); };
}

// ---- robots.txt (24h in-memory cache) ----
const robotsCache = new Map<string, { at: number; txt: string | null }>();
async function robotsAllows(u: URL): Promise<boolean> {
  const origin = u.origin;
  let ent = robotsCache.get(origin);
  if (!ent || Date.now() - ent.at > 86_400_000) {
    let txt: string | null = null;
    try {
      const r = await rawGet(new URL("/robots.txt", origin), { maxBytes: 300_000, timeoutMs: 8000, accept: "text/plain" });
      txt = r.ok ? r.body : null; // 404 etc. → allow
    } catch { txt = null; }
    ent = { at: Date.now(), txt };
    robotsCache.set(origin, ent);
  }
  if (!ent.txt) return true;
  const robots = robotsParser(new URL("/robots.txt", origin).href, ent.txt);
  return robots.isAllowed(u.href, "VigieBot") !== false;
}

async function readLimited(res: Response, maxBytes: number): Promise<{ text: string; truncated: boolean }> {
  if (!res.body) return { text: await res.text(), truncated: false };
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      chunks.push(value.slice(0, value.byteLength - (total - maxBytes)));
      truncated = true;
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  return { text: new TextDecoder("utf-8").decode(Buffer.concat(chunks)), truncated };
}

async function rawGet(start: URL, opts: SafeFetchOpts): Promise<SafeFetchResult> {
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    checkUrl(url);
    await assertPublicHost(url.hostname);
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": UA(), Accept: opts.accept ?? "text/html,application/json;q=0.9,*/*;q=0.8", "Accept-Language": "en", ...opts.headers },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    const { text, truncated } = await readLimited(res, opts.maxBytes ?? 3_000_000);
    return { ok: res.ok, status: res.status, finalUrl: url.href, contentType: res.headers.get("content-type") ?? "", body: text, truncated };
  }
  return { ok: false, status: 0, finalUrl: url.href, contentType: "", body: "", error: "too_many_redirects" };
}

export async function safeFetch(input: string, opts: SafeFetchOpts = {}): Promise<SafeFetchResult> {
  let u: URL;
  try { u = new URL(input); } catch { return { ok: false, status: 0, finalUrl: input, contentType: "", body: "", error: "invalid_url" }; }
  try {
    checkUrl(u);
    await assertPublicHost(u.hostname);
    if (opts.respectRobots !== false && !(await robotsAllows(u))) {
      return { ok: false, status: 0, finalUrl: u.href, contentType: "", body: "", error: "blocked_robots" };
    }
    const release = await acquire(u.hostname);
    try { return await rawGet(u, opts); } finally { release(); }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch_failed";
    return { ok: false, status: 0, finalUrl: u.href, contentType: "", body: "", error: /timeout|abort/i.test(msg) ? "timeout" : msg };
  }
}

/** Public-API GET (no robots check) with JSON parsing. Used by connectors for documented public APIs. */
export async function fetchJson<T = unknown>(url: string, init?: { method?: string; body?: unknown; timeoutMs?: number }): Promise<T> {
  const u = new URL(url);
  checkUrl(u);
  await assertPublicHost(u.hostname);
  const res = await fetch(u, {
    method: init?.method ?? "GET",
    headers: { "User-Agent": UA(), Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(init?.timeoutMs ?? 20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}
