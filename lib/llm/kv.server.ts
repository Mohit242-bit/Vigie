// Tiny key-value layer for gateway state (budgets, cooldowns, shared demo cache).
// Default: in-process memory (right for one long-running server). Optional: Upstash Redis REST (free tier, no card),
// which makes the state survive serverless cold starts and be shared by every instance (Vercel etc.).
// Every Upstash failure degrades to the in-process fallback; the app never breaks because the KV is down.

export interface KV {
  readonly kind: "memory" | "upstash";
  /** true while the remote store is failing and we are serving from the local fallback */
  degraded: boolean;
  get(key: string): Promise<string | null>;
  mget(keys: string[]): Promise<(string | null)[]>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string, ttlSec: number): Promise<number>;
}

export function createMemoryKV(now: () => number = Date.now): KV {
  const m = new Map<string, { v: string; exp: number }>();
  const live = (k: string) => {
    const e = m.get(k);
    if (!e) return undefined;
    if (e.exp <= now()) { m.delete(k); return undefined; }
    return e;
  };
  return {
    kind: "memory",
    degraded: false,
    async get(k) { return live(k)?.v ?? null; },
    async mget(keys) { return keys.map((k) => live(k)?.v ?? null); },
    async set(k, v, ttl) {
      m.set(k, { v, exp: now() + ttl * 1000 });
      if (m.size > 5000) { for (const key of m.keys()) { m.delete(key); if (m.size <= 4000) break; } }
    },
    async del(k) { m.delete(k); },
    async incr(k, ttl) {
      const e = live(k);
      const n = (e ? Number(e.v) || 0 : 0) + 1;
      m.set(k, { v: String(n), exp: e ? e.exp : now() + ttl * 1000 });
      return n;
    },
  };
}

export function createUpstashKV(url: string, token: string, fetchImpl: () => typeof fetch = () => fetch, fallback: KV = createMemoryKV()): KV {
  const base = url.replace(/\/$/, "");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetchImpl()(base + path, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(1500) });
    if (!res.ok) throw new Error(`kv_http_${res.status}`);
    return (await res.json()) as T;
  }
  const kv: KV = {
    kind: "upstash",
    degraded: false,
    async get(k) {
      try { const j = await post<{ result?: string | null }>("", ["GET", k]); kv.degraded = false; return j.result ?? null; }
      catch { kv.degraded = true; return fallback.get(k); }
    },
    async mget(keys) {
      if (!keys.length) return [];
      try {
        const j = await post<{ result?: (string | null)[] }>("", ["MGET", ...keys]);
        if (!Array.isArray(j.result) || j.result.length !== keys.length) throw new Error("kv_bad_reply");
        kv.degraded = false;
        return j.result.map((x) => (x == null ? null : String(x)));
      } catch { kv.degraded = true; return fallback.mget(keys); }
    },
    async set(k, v, ttl) {
      try { await post("", ["SET", k, v, "EX", ttl]); kv.degraded = false; }
      catch { kv.degraded = true; await fallback.set(k, v, ttl); }
    },
    async del(k) {
      try { await post("", ["DEL", k]); kv.degraded = false; }
      catch { kv.degraded = true; await fallback.del(k); }
    },
    async incr(k, ttl) {
      try {
        const j = await post<{ result?: number }[]>("/pipeline", [["INCR", k], ["EXPIRE", k, ttl, "NX"]]);
        const n = Number(j[0]?.result);
        if (!Number.isFinite(n)) throw new Error("kv_bad_reply");
        kv.degraded = false;
        return n;
      } catch { kv.degraded = true; return fallback.incr(k, ttl); }
    },
  };
  return kv;
}

let shared: KV | undefined;
/** KV from the environment: UPSTASH_REDIS_REST_URL/TOKEN, or the KV_REST_API_URL/TOKEN names Vercel's integration sets. */
export function defaultKV(env: Record<string, string | undefined> = process.env): KV {
  if (shared) return shared;
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  shared = url && token && /^https:\/\//.test(url) ? createUpstashKV(url, token) : createMemoryKV();
  return shared;
}
export function __resetDefaultKV() { shared = undefined; }
