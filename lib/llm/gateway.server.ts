// Free-LLM gateway v2 (quota-proof). Server-side only (reads process.env). Never log request bodies or keys.
//
// Why it exists: every free tier is small (Groq 100 requests a day per model, OpenRouter 50 a day per account, Gemini's per-model quotas
// are only visible in AI Studio). So instead of one provider order we keep a pool of LANES (provider + model, see lanes.ts), each with its
// own minute and day budget, and learn the real limits from 429 responses. A request walks the best lanes first and never waits on a
// spent one. When every lane is spent the caller gets `fallback: "rules"` and the product keeps working in rules-only mode.
//
// Layers a request can be answered from, cheapest first: pre-baked demo cache → in-process LRU → shared demo cache (KV) → in-flight
// request with the same input (single flight) → a lane.
import { z } from "zod";
import { INPUT_SCHEMAS, OUTPUT_SCHEMAS, type Task, type Tier } from "./schemas";
import { sha256Hex } from "@/lib/hash";
import * as triage from "./prompts/triage";
import * as analyze from "./prompts/analyze";
import * as icpRubric from "./prompts/icpRubric";
import * as accountExtract from "./prompts/accountExtract";
import * as opener from "./prompts/opener";
import * as oppExtract from "./prompts/oppExtract";
import { repairPrompt } from "./prompts/repair";
import { BASES, ENV_KEYS, LANE_SPECS, PROVIDERS, DEFAULT_ORDER, modelsUrl, pinnedSpecs, type LaneCaps, type LaneSpec, type ProviderId } from "./lanes";
import { __resetDefaultKV, defaultKV, type KV } from "./kv.server";
import { classifyRateLimit, cooldownAfter429, estimateTokens, pickBestId, type LimitInfo } from "./limits";
import { bakedCount, bakedLookup } from "./baked.server";

export { DEFAULT_ORDER };
export type { ProviderId };

export interface GatewayRequest {
  task: Task; tier: Tier; input: unknown;
  /** optional allowlist + gentle preference; the browser no longer sends it */
  providerOrder?: ProviderId[];
  byok?: Partial<Record<Exclude<ProviderId, "ollama">, string>>;
  noCache?: boolean;
  /** inputs come from the canned demo workspace (no private data), so results may be shared between visitors */
  demo?: boolean;
  /** use exactly this lane (scripts/ai-probe.ts only) */
  onlyLane?: string;
  ip?: string;
}
export interface GatewayMeta {
  provider: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; cached: boolean; attempts: number;
  lane?: string;
  source?: "live" | "memory" | "shared" | "baked" | "coalesced";
}
export type GatewayResult =
  | { ok: true; data: unknown; meta: GatewayMeta }
  | { ok: false; error: "budget_exhausted" | "all_providers_failed" | "invalid_input"; fallback: "rules"; detail?: string; retryAfterSec?: number };

const PROMPTS = { triage, analyze, icpRubric, accountExtract, opener, oppExtract } as const;
const MAX_TOKENS: Record<Task, number> = { triage: 1200, analyze: 1400, icpRubric: 900, accountExtract: 1500, opener: 300, oppExtract: 2000 };
const TOTAL_MS = 50_000;
const PER_ATTEMPT_MS: Record<Tier, number> = { cheap: 22_000, deep: 35_000 };
const MAX_LANE_TRIES = 6;
const MAX_PACE_WAIT_MS = 8_000;
const SECOND_PASS_MAX_WAIT_MS = 6_000;
const NOT_CHAT = /whisper|guard|safeguard|tts|orpheus|playai|embed|image|vision-only|moderation|transcribe|rerank/i;
const HOUR = 3_600_000;

// ---------- injectable environment (tests drive the clock and the KV) ----------
interface Deps { kv: KV; now: () => number; sleep: (ms: number) => Promise<void>; env: Record<string, string | undefined> }
let deps: Deps | undefined;
const D = (): Deps => (deps ??= { kv: defaultKV(), now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), env: process.env });
export function __setGatewayDeps(p: Partial<Deps>) { deps = { ...D(), ...p }; }

// ---------- in-process state ----------
interface Cooldown { until: number; strikes: number; reason: string }
interface Learned extends LaneCaps { noReasoning?: boolean }
const rpmWin = new Map<string, number[]>();
const tpmWin = new Map<string, { t: number; n: number }[]>();
const lru = new Map<string, { data: unknown; meta: GatewayMeta }>();
const inflight = new Map<string, Promise<GatewayResult>>();
const modelsMem = new Map<string, { at: number; ids: string[] | null }>();
const cdLocal = new Map<string, Cooldown>();
const dayLocal = new Map<string, number>();
const learned = new Map<string, Learned>();
const health = new Map<string, { errors: number; quality: number }>();

export function __resetGatewayState() {
  rpmWin.clear(); tpmWin.clear(); lru.clear(); inflight.clear(); modelsMem.clear(); cdLocal.clear(); dayLocal.clear(); learned.clear(); health.clear();
  deps = undefined; __resetDefaultKV();
}

// ---------- model resolution ----------
/** Pure: the best free lane's model for a provider, given the ids the provider lists. Used by tests and `npm run ai:probe`. */
export function pickModel(provider: ProviderId, tier: Tier, ids: string[]): string | undefined {
  const usable = ids.filter((id) => !NOT_CHAT.test(id) && (provider !== "openrouter" || id.endsWith(":free")));
  const specs = LANE_SPECS.filter((s) => s.provider === provider).sort((a, b) => b.rank[tier] - a.rank[tier]);
  for (const s of specs) {
    const hit = s.match ? pickBestId(usable, s.match) : usable.includes(s.model) ? s.model : undefined;
    if (hit) return hit;
  }
  return provider === "ollama" ? usable[0] : undefined; // a local model the user chose is always free
}

function modelIdsFrom(json: unknown): string[] {
  const j = json as { data?: { id?: string }[]; models?: { name?: string }[] } | { id?: string; name?: string }[];
  const raw = Array.isArray(j) ? j.map((m) => m.id ?? m.name) : (j.data?.map((m) => m.id) ?? j.models?.map((m) => m.name) ?? []);
  return raw.filter((x): x is string => typeof x === "string").map((id) => id.replace(/^models\//, ""));
}
const authHeaders = (provider: ProviderId, key?: string): Record<string, string> => ({
  ...(key ? { Authorization: `Bearer ${key}` } : {}),
  ...(provider === "github" ? { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } : {}),
});

/** Model ids a provider offers, cached for an hour (a minute after a failure). null = unknown (then lanes use their default id). */
async function discover(provider: ProviderId, tag: string, key: string | undefined): Promise<string[] | null> {
  const d = D();
  const ck = `${provider}|${tag}`;
  const hit = modelsMem.get(ck);
  if (hit && d.now() - hit.at < (hit.ids ? HOUR : 60_000)) return hit.ids;
  const base = BASES[provider](d.env);
  if (!base) return null;
  try {
    const res = await fetch(modelsUrl(provider, base), { headers: authHeaders(provider, key), signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(String(res.status));
    const ids = modelIdsFrom(await res.json());
    modelsMem.set(ck, { at: d.now(), ids });
    return ids;
  } catch {
    modelsMem.set(ck, { at: d.now(), ids: null });
    return null;
  }
}

// ---------- lanes and their persisted state ----------
interface Lane { spec: LaneSpec; provider: ProviderId; tag: string; key?: string; shared: boolean; model: string | null; winKey: string; stateId: string }
const cdKey = (tag: string, id: string) => `vg:cd:${tag}:${id}`;
const dayKey = (tag: string, id: string, day: string) => `vg:day:${tag}:${id}:${day}`;
const laneCdKeys = (l: Lane) => [cdKey(l.tag, l.spec.id), ...(l.spec.group ? [cdKey(l.tag, `g:${l.spec.group}`)] : []), cdKey(l.tag, `p:${l.provider}`)];
const learnedKey = (l: Lane) => `${l.tag}|${l.spec.id}`;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const parseCd = (s: string | null | undefined): Cooldown | undefined => { if (!s) return undefined; try { const c = JSON.parse(s) as Cooldown; return typeof c.until === "number" ? c : undefined; } catch { return undefined; } };

async function keyTag(secret: string | undefined): Promise<string> { return secret ? "b" + (await sha256Hex(secret)).slice(0, 10) : "shared"; }

/** All lanes whose provider has a credential (BYOK key, server key or local base URL), with the model id resolved. */
async function buildLanes(req: Pick<GatewayRequest, "byok" | "providerOrder">): Promise<Lane[]> {
  const d = D();
  const specs = [...pinnedSpecs(d.env), ...LANE_SPECS].filter((s) => !req.providerOrder?.length || req.providerOrder.includes(s.provider));
  const creds = new Map<ProviderId, { key?: string; tag: string; shared: boolean }>();
  // Operator switch: AI_DISABLED_PROVIDERS=gemini (comma-separated) means that provider is never contacted, even with a visitor's own key.
  const off = new Set((d.env.AI_DISABLED_PROVIDERS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
  for (const p of PROVIDERS) {
    if (off.has(p)) continue;
    if (p === "ollama") { if (BASES.ollama(d.env)) creds.set(p, { tag: "local", shared: false }); continue; }
    const byokKey = req.byok?.[p]?.trim() || undefined;
    const key = byokKey ?? d.env[ENV_KEYS[p]]?.trim();
    if (key) creds.set(p, { key, tag: await keyTag(byokKey), shared: !byokKey });
  }
  const lanes: Lane[] = [];
  for (const spec of specs) {
    const c = creds.get(spec.provider);
    if (!c) continue;
    let model: string | null = spec.model;
    if (spec.match) {
      const ids = await discover(spec.provider, c.tag, c.key);
      if (ids) {
        const usable = ids.filter((id) => !NOT_CHAT.test(id) && (spec.provider !== "openrouter" || id.endsWith(":free")));
        model = pickBestId(usable, spec.match) ?? (spec.provider === "ollama" ? usable[0] ?? null : null);
      }
    }
    lanes.push({ spec, provider: spec.provider, tag: c.tag, key: c.key, shared: c.shared, model, winKey: `${c.tag}|${spec.group ? "g:" + spec.group : spec.id}`, stateId: spec.group ? `g:${spec.group}` : spec.id });
  }
  // two pins or a pin and a curated lane can resolve to the same model: keep the first (highest ranked)
  const seen = new Set<string>();
  return lanes.filter((l) => { const k = `${l.provider}|${l.tag}|${l.model}`; if (!l.model) return true; if (seen.has(k)) return false; seen.add(k); return true; });
}

interface Snapshot { now: number; day: string; vals: Map<string, string | null>; ipCount: number; globalCount: number; ipKey: string; globalKey: string; respKey?: string }

async function loadSnapshot(lanes: Lane[], ip: string): Promise<Snapshot> {
  const d = D();
  const now = d.now(), day = isoDay(now);
  const ipKey = `vg:ip:${day}:${(await sha256Hex(ip)).slice(0, 16)}`, globalKey = `vg:g:${day}`;
  const keys = new Set<string>([ipKey, globalKey]);
  for (const l of lanes) { laneCdKeys(l).forEach((k) => keys.add(k)); keys.add(dayKey(l.tag, l.stateId, day)); }
  const list = [...keys];
  const out = await d.kv.mget(list).catch(() => list.map(() => null));
  const vals = new Map(list.map((k, i) => [k, out[i] ?? null]));
  return { now, day, vals, ipKey, globalKey, ipCount: Number(vals.get(ipKey) ?? 0) || 0, globalCount: Number(vals.get(globalKey) ?? 0) || 0 };
}

function cooldownOf(l: Lane, s: Snapshot): Cooldown | undefined {
  let best: Cooldown | undefined;
  for (const k of laneCdKeys(l)) for (const c of [cdLocal.get(k), parseCd(s.vals.get(k))]) if (c && c.until > s.now && (!best || c.until > best.until)) best = c;
  return best;
}
const usedToday = (l: Lane, s: Snapshot) => Math.max(Number(s.vals.get(dayKey(l.tag, l.stateId, s.day)) ?? 0) || 0, dayLocal.get(dayKey(l.tag, l.stateId, s.day)) ?? 0);
const capsOf = (l: Lane): Required<Pick<LaneCaps, "noSystem" | "noJson">> & { reasoning: boolean } => {
  const lr = learned.get(learnedKey(l));
  return { noSystem: !!(l.spec.caps?.noSystem || lr?.noSystem), noJson: !!(l.spec.caps?.noJson || lr?.noJson), reasoning: !!l.spec.caps?.reasoningEffort && !lr?.noReasoning };
};

async function setCooldown(l: Lane, scope: "lane" | "group" | "provider", ms: number, reason: string, s: Snapshot) {
  const d = D();
  const id = scope === "lane" ? l.spec.id : scope === "group" ? `g:${l.spec.group}` : `p:${l.provider}`;
  const k = cdKey(l.tag, id);
  const prev = cdLocal.get(k) ?? parseCd(s.vals.get(k));
  const strikes = prev && d.now() - prev.until < 30 * 60_000 ? prev.strikes + 1 : 1;
  const c: Cooldown = { until: d.now() + ms, strikes, reason };
  cdLocal.set(k, c);
  await d.kv.set(k, JSON.stringify(c), Math.ceil(ms / 1000) + 1800).catch(() => {});
  return c;
}
function strikesFor(l: Lane, s: Snapshot): number {
  const prev = cdLocal.get(cdKey(l.tag, l.spec.id)) ?? parseCd(s.vals.get(cdKey(l.tag, l.spec.id)));
  return prev && D().now() - prev.until < 30 * 60_000 ? prev.strikes + 1 : 1;
}

// ---------- pacing ----------
function rpmWait(l: Lane, now: number): number {
  if (!isFinite(l.spec.rpm)) return 0;
  const w = (rpmWin.get(l.winKey) ?? []).filter((t) => now - t < 60_000);
  rpmWin.set(l.winKey, w);
  return w.length < l.spec.rpm ? 0 : w[w.length - l.spec.rpm] + 60_000 - now + 25;
}
function tpmWait(l: Lane, need: number, now: number): number {
  if (!isFinite(l.spec.tpm)) return 0;
  if (need > l.spec.tpm) return Infinity;
  const w = (tpmWin.get(l.winKey) ?? []).filter((e) => now - e.t < 60_000);
  tpmWin.set(l.winKey, w);
  let used = w.reduce((a, e) => a + e.n, 0);
  if (used + need <= l.spec.tpm) return 0;
  for (const e of w) { used -= e.n; if (used + need <= l.spec.tpm) return e.t + 60_000 - now + 25; }
  return 60_000;
}
const paceWait = (l: Lane, need: number, now: number) => Math.max(rpmWait(l, now), tpmWait(l, need, now));
function reserve(l: Lane, need: number, now: number) {
  (rpmWin.get(l.winKey) ?? rpmWin.set(l.winKey, []).get(l.winKey)!).push(now);
  const e = { t: now, n: need };
  (tpmWin.get(l.winKey) ?? tpmWin.set(l.winKey, []).get(l.winKey)!).push(e);
  return e;
}

// ---------- chat ----------
interface ChatMsg { role: "system" | "user" | "assistant"; content: string }
type ChatOk = { ok: true; content: string; tokensIn: number; tokensOut: number }
type ChatFail =
  | { ok: false; kind: "rate_limited"; info: LimitInfo }
  | { ok: false; kind: "auth" | "payment" | "forbidden" | "not_found" | "too_big" | "bad_request" | "transient" | "deadline" | "empty" };

export function stripCodeFences(text: string): string {
  let t = text.trim();
  t = t.replace(/^```[a-zA-Z]*\s*\n?/, "").replace(/\n?```\s*$/, "").trim();
  if (!t.startsWith("{")) {
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) t = t.slice(a, b + 1);
  }
  return t;
}
const stripThink = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

function foldSystem(messages: ChatMsg[]): ChatMsg[] {
  const sys = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const rest = messages.filter((m) => m.role !== "system");
  if (!sys) return rest;
  const i = rest.findIndex((m) => m.role === "user");
  if (i < 0) return [{ role: "user", content: sys }, ...rest];
  const out = [...rest];
  out[i] = { role: "user", content: `${sys}\n\n---\n\n${out[i].content}` };
  return out;
}
const textOf = async (res: Response) => { try { return (await res.text()).slice(0, 4000); } catch { return ""; } };

async function chat(l: Lane, messages: ChatMsg[], maxTokens: number, tier: Tier, deadline: number): Promise<ChatOk | ChatFail> {
  const d = D();
  const base = BASES[l.provider](d.env)!;
  const lk = learnedKey(l);
  let tokens = maxTokens + (capsOf(l).reasoning ? 1000 : 0);
  const inTok = estimateTokens(messages.map((m) => m.content).join("\n"));
  let transient = 0, grew = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    const remaining = deadline - d.now();
    if (remaining < 2500) return { ok: false, kind: "deadline" };
    const caps = capsOf(l);
    const body: Record<string, unknown> = { model: l.model, messages: caps.noSystem ? foldSystem(messages) : messages, max_tokens: tokens };
    if (l.spec.temp !== null) body.temperature = l.spec.temp;
    if (!caps.noJson) body.response_format = { type: "json_object" };
    if (caps.reasoning) body.reasoning_effort = tier === "cheap" ? "low" : "medium";
    let res: Response;
    try {
      res = await fetch(base + "/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", ...authHeaders(l.provider, l.key) },
        body: JSON.stringify(body), signal: AbortSignal.timeout(Math.min(PER_ATTEMPT_MS[tier], remaining)),
      });
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      if (!timedOut && transient++ === 0 && d.now() + 4500 < deadline) { await d.sleep(800); continue; }
      return { ok: false, kind: "transient" };
    }
    const s = res.status;
    if (s === 429) return { ok: false, kind: "rate_limited", info: classifyRateLimit(res.headers, await textOf(res), d.now()) };
    if (s === 401) return { ok: false, kind: "auth" };
    if (s === 402) return { ok: false, kind: "payment" };
    if (s === 403) return { ok: false, kind: "forbidden" };
    if (s === 404) return { ok: false, kind: "not_found" };
    if (s === 413) return { ok: false, kind: "too_big" };
    if (s === 400 || s === 422) {
      const t = await textOf(res);
      const lr = learned.get(lk) ?? {};
      if (!caps.noJson && /response_format|json_object|json_schema|json mode/i.test(t)) { learned.set(lk, { ...lr, noJson: true }); continue; }
      if (!caps.noSystem && /system|developer instruction|instruction.*(not|n't).*(enabled|supported)/i.test(t)) { learned.set(lk, { ...lr, noSystem: true }); continue; }
      if (caps.reasoning && /reasoning|thinking/i.test(t)) { learned.set(lk, { ...lr, noReasoning: true }); tokens = maxTokens; continue; }
      if (/context|too (long|large)|maximum|exceed|reduce|token limit/i.test(t)) return { ok: false, kind: "too_big" };
      return { ok: false, kind: "bad_request" };
    }
    if (s >= 500 || s === 408 || s === 409 || s === 425) {
      if (transient++ === 0 && d.now() + 5500 < deadline) { await d.sleep(1200); continue; }
      return { ok: false, kind: "transient" };
    }
    if (!res.ok) return { ok: false, kind: "bad_request" };
    const json = (await res.json().catch(() => null)) as { choices?: { message?: { content?: unknown }; finish_reason?: string }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } } | null;
    if (!json) return { ok: false, kind: "transient" };
    const choice = json.choices?.[0];
    if (choice?.finish_reason === "length" && !grew) {
      grew = true; tokens *= 2;
      if (inTok + tokens > l.spec.maxRequestTokens) return { ok: false, kind: "too_big" };
      continue;
    }
    const c = choice?.message?.content;
    const content = stripThink(typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => (p as { text?: string }).text ?? "").join("") : "");
    if (!content) return { ok: false, kind: "empty" };
    return { ok: true, content, tokensIn: json.usage?.prompt_tokens ?? inTok, tokensOut: json.usage?.completion_tokens ?? estimateTokens(content) };
  }
  return { ok: false, kind: "transient" };
}

function buildMessages(task: Task, input: unknown): ChatMsg[] {
  const p = PROMPTS[task] as { system: string | ((d: string) => string); buildUser: (i: never) => string };
  const sys = typeof p.system === "function" ? p.system((input as { today: string }).today) : p.system;
  return [{ role: "system", content: sys }, { role: "user", content: p.buildUser(input as never) }];
}
function tryParse(schema: z.ZodType, text: string): { ok: true; data: unknown } | { ok: false; error: string } {
  let obj: unknown;
  try { obj = JSON.parse(stripCodeFences(text)); } catch { return { ok: false, error: "reply was not valid JSON" }; }
  const r = schema.safeParse(obj);
  return r.success ? { ok: true, data: r.data } : { ok: false, error: z.prettifyError(r.error) };
}

// ---------- cache keys ----------
const omit = <T extends object>(o: T, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
/** Fields that change between runs without changing the question (timestamps, the user's other rivals, per-user few-shot memory) are left out of the demo cache key. */
function canonicalInput(task: Task, input: unknown): unknown {
  if (task === "triage") {
    const i = input as { founder: object };
    return omit({ ...i, founder: omit(i.founder, ["rivalNames"]) }, ["examples"]); // the rival list and few-shot memory differ per user
  }
  if (task === "analyze") return omit(input as object, ["recent", "fromAt", "toAt"]);
  return input;
}
/** Key of the pre-baked and shared demo caches. Exported for scripts/bake-demo-cache.ts. */
export async function demoCacheKey(task: Task, tier: Tier, input: unknown): Promise<string | null> {
  const parsed = INPUT_SCHEMAS[task].safeParse(input);
  if (!parsed.success) return null;
  const v = (PROMPTS[task] as { PROMPT_VERSION: string }).PROMPT_VERSION;
  return sha256Hex(`demo|${task}|${v}|${tier}|${JSON.stringify(canonicalInput(task, parsed.data))}`);
}

// ---------- the public entry point ----------
export async function runTask(req: GatewayRequest): Promise<GatewayResult> {
  const d = D();
  const started = d.now();
  const parsedIn = INPUT_SCHEMAS[req.task].safeParse(req.input);
  if (!parsedIn.success) return { ok: false, error: "invalid_input", fallback: "rules", detail: z.prettifyError(parsedIn.error).slice(0, 300) };
  const input = parsedIn.data;
  const promptVersion = (PROMPTS[req.task] as { PROMPT_VERSION: string }).PROMPT_VERSION;
  const cacheKey = await sha256Hex(`${req.task}|${promptVersion}|${req.tier}|${JSON.stringify(input)}`);
  const hit = (data: unknown, m: Partial<GatewayMeta>, source: NonNullable<GatewayMeta["source"]>): GatewayResult => ({
    ok: true, data, meta: { provider: "cache", model: "cache", tokensIn: 0, tokensOut: 0, ...m, latencyMs: d.now() - started, cached: true, attempts: 0, source },
  });
  let dKey: string | null = null;
  if (!req.noCache) {
    if (req.demo) {
      dKey = await demoCacheKey(req.task, req.tier, input);
      const b = dKey ? bakedLookup(dKey) : undefined;
      if (b) { const ok = (OUTPUT_SCHEMAS[req.task] as z.ZodType).safeParse(b.data); if (ok.success) return hit(ok.data, b.meta, "baked"); }
    }
    const m = lru.get(cacheKey);
    if (m) { lru.delete(cacheKey); lru.set(cacheKey, m); return hit(m.data, m.meta, "memory"); }
    if (req.demo && dKey) {
      const raw = await d.kv.get(`vg:resp:${dKey}`).catch(() => null);
      if (raw) { try { const e = JSON.parse(raw) as { data: unknown; meta: GatewayMeta }; const ok = (OUTPUT_SCHEMAS[req.task] as z.ZodType).safeParse(e.data); if (ok.success) return hit(ok.data, e.meta, "shared"); } catch { /* ignore a corrupt entry */ } }
    }
    const running = inflight.get(cacheKey);
    if (running) { const r = await running; return r.ok ? { ok: true, data: r.data, meta: { ...r.meta, cached: true, attempts: 0, latencyMs: d.now() - started, source: "coalesced" } } : r; }
  }
  const run = execute(req, input, started, cacheKey, dKey).catch((): GatewayResult => ({ ok: false, error: "all_providers_failed", fallback: "rules", detail: "internal_error" }));
  if (req.noCache) return run;
  inflight.set(cacheKey, run);
  try { return await run; } finally { inflight.delete(cacheKey); }
}

async function execute(req: GatewayRequest, input: unknown, started: number, cacheKey: string, dKey: string | null): Promise<GatewayResult> {
  const d = D();
  const deadline = started + TOTAL_MS;
  const schema = OUTPUT_SCHEMAS[req.task] as z.ZodType;
  const ip = req.ip ?? "unknown";
  const messages = buildMessages(req.task, input);
  const inTok = estimateTokens(messages.map((m) => m.content).join("\n"));

  const need = (l: Lane) => inTok + MAX_TOKENS[req.task] + (capsOf(l).reasoning ? 1000 : 0);
  let lanes = await buildLanes(req);
  if (!lanes.length) return { ok: false, error: "all_providers_failed", fallback: "rules", detail: "no AI provider is configured" };
  // A big triage batch can be too large for small-window lanes (Groq allows ~8K tokens a minute). Split it instead of giving up.
  if (req.task === "triage" && !lanes.some((l) => l.model && need(l) <= l.spec.maxRequestTokens)) {
    const split = await runSplit(req, input as { changes: unknown[] }, started);
    if (split) return split;
  }
  const snap = await loadSnapshot(lanes, ip);
  const perIpMax = Number(d.env.AI_DAILY_CALLS_PER_IP ?? 60), globalMax = Number(d.env.AI_DAILY_CALLS_GLOBAL ?? 800);
  const sharedOk = snap.ipCount < perIpMax && snap.globalCount < globalMax;
  let budgetBlocked = false;
  if (!sharedOk) { budgetBlocked = lanes.some((l) => l.shared); lanes = lanes.filter((l) => !l.shared); }
  if (!lanes.length) return { ok: false, error: budgetBlocked ? "budget_exhausted" : "all_providers_failed", fallback: "rules" };

  const bias = (p: ProviderId) => { const i = req.providerOrder?.indexOf(p) ?? -1; return i < 0 || !req.providerOrder ? 0 : (req.providerOrder.length - i) * 0.3; };
  const why = new Map<string, string>();
  let charged = false;
  const charge = async () => {
    if (charged) return; charged = true;
    await Promise.all([d.kv.incr(snap.ipKey, 36 * 3600), d.kv.incr(snap.globalKey, 36 * 3600)]).catch(() => {});
  };

  const candidates = () => {
    const now = d.now();
    const ready: { l: Lane; score: number; wait: number }[] = [];
    let soonest = Infinity;
    for (const l of lanes) {
      if (req.onlyLane && l.spec.id !== req.onlyLane) continue;
      const note = (r: string) => why.set(l.spec.id, r);
      if (!l.model) { note("model not offered"); continue; }
      const cd = cooldownOf(l, { ...snap, now });
      if (cd) { note(`cooling (${cd.reason})`); soonest = Math.min(soonest, cd.until - now); continue; }
      const budget = l.shared ? l.spec.rpd : Infinity;
      const used = usedToday(l, snap);
      if (used >= budget) { note("daily budget spent"); continue; }
      if (need(l) > l.spec.maxRequestTokens) { note("request too large for this lane"); continue; }
      const wait = paceWait(l, need(l), now);
      if (wait > MAX_PACE_WAIT_MS) { note("paced"); soonest = Math.min(soonest, wait); continue; }
      const headroom = isFinite(budget) ? Math.max(0, 1 - used / budget) : 1;
      ready.push({ l, wait, score: l.spec.rank[req.tier] * (0.6 + 0.4 * headroom) + bias(l.provider) + (l.shared || l.provider === "ollama" ? 0 : 2) });
    }
    const now0 = ready.filter((r) => r.wait === 0).sort((a, b) => b.score - a.score);
    const later = ready.filter((r) => r.wait > 0).sort((a, b) => a.wait - b.wait || b.score - a.score);
    return { ready: [...now0, ...later], soonest };
  };

  const tried = new Set<string>();
  let tries = 0, soonest = Infinity;
  for (let pass = 0; pass < 2; pass++) {
    for (const { l } of candidates().ready) {
      if (tried.has(l.spec.id)) continue;
      if (cooldownOf(l, { ...snap, now: d.now() })) continue; // an earlier failure in this very request may have cooled it (or its group or provider)
      if (tries >= MAX_LANE_TRIES || d.now() > deadline - 4000) break;
      tried.add(l.spec.id); tries++;
      const out = await attemptLane(l, req, messages, schema, need(l), deadline, snap, why, l.shared ? charge : async () => {});
      if (out) {
        const meta: GatewayMeta = { provider: l.provider, model: l.model!, tokensIn: out.tokensIn, tokensOut: out.tokensOut, latencyMs: d.now() - started, cached: false, attempts: out.attempts, lane: l.spec.id, source: "live" };
        lru.set(cacheKey, { data: out.data, meta });
        if (lru.size > 500) lru.delete(lru.keys().next().value!);
        if (req.demo && dKey) await d.kv.set(`vg:resp:${dKey}`, JSON.stringify({ data: out.data, meta }), 14 * 86_400).catch(() => {});
        return { ok: true, data: out.data, meta };
      }
    }
    // Everything is cooling or paced. If a lane frees up within a few seconds, wait for it once instead of failing.
    const after = candidates();
    soonest = after.soonest;
    const untried = after.ready.some((r) => !tried.has(r.l.spec.id));
    if (pass === 0 && !untried && isFinite(soonest) && soonest <= SECOND_PASS_MAX_WAIT_MS && deadline - d.now() > soonest + 9000) { tried.clear(); tries = 0; await d.sleep(soonest + 50); continue; }
    break;
  }
  const detail = [...why].map(([id, r]) => `${id}: ${r}`).join("; ").slice(0, 400);
  const retryAfterSec = isFinite(soonest) ? Math.ceil(soonest / 1000) : undefined;
  return { ok: false, error: !tries && budgetBlocked ? "budget_exhausted" : "all_providers_failed", fallback: "rules", detail, retryAfterSec };
}

/** Triage results are a list keyed by change id, so a batch can be answered in two halves and merged. */
async function runSplit(req: GatewayRequest, input: { changes: unknown[] }, started: number): Promise<GatewayResult | null> {
  if (input.changes.length < 2) return null;
  const mid = Math.ceil(input.changes.length / 2);
  const a = await runTask({ ...req, input: { ...input, changes: input.changes.slice(0, mid) } });
  if (!a.ok) return a;
  const b = await runTask({ ...req, input: { ...input, changes: input.changes.slice(mid) } });
  if (!b.ok) return b;
  const ra = (a.data as { results: unknown[] }).results, rb = (b.data as { results: unknown[] }).results;
  return {
    ok: true, data: { results: [...ra, ...rb] },
    meta: {
      provider: a.meta.provider === b.meta.provider ? a.meta.provider : "mixed", model: a.meta.model === b.meta.model ? a.meta.model : "mixed",
      tokensIn: a.meta.tokensIn + b.meta.tokensIn, tokensOut: a.meta.tokensOut + b.meta.tokensOut, latencyMs: D().now() - started,
      cached: a.meta.cached && b.meta.cached, attempts: a.meta.attempts + b.meta.attempts, lane: a.meta.lane, source: a.meta.cached && b.meta.cached ? a.meta.source : "live",
    },
  };
}

/** Run one lane. Returns the validated result, or null after recording why the lane failed (so the caller moves on). */
async function attemptLane(
  l: Lane, req: GatewayRequest, messages: ChatMsg[], schema: z.ZodType, need: number, deadline: number,
  snap: Snapshot, why: Map<string, string>, charge: () => Promise<void>,
): Promise<{ data: unknown; tokensIn: number; tokensOut: number; attempts: number } | null> {
  const d = D();
  const fail = (r: string) => { why.set(l.spec.id, r); return null; };
  // pace: wait for a free minute slot if one opens soon, otherwise let the next lane take it
  for (let i = 0; ; i++) {
    const w = paceWait(l, need, d.now());
    if (w <= 0) break;
    if (i >= 2 || w > MAX_PACE_WAIT_MS || d.now() + w > deadline - 6000) return fail("paced");
    await d.sleep(w);
  }
  const slot = reserve(l, need, d.now());
  if (l.shared) {
    await charge();
    const n = await d.kv.incr(dayKey(l.tag, l.stateId, snap.day), 36 * 3600).catch(() => 0);
    if (n) dayLocal.set(dayKey(l.tag, l.stateId, snap.day), n);
    if (n > l.spec.rpd) return fail("daily budget spent");
  }
  const hk = learnedKey(l);
  const h = health.get(hk) ?? { errors: 0, quality: 0 };
  const maxTokens = MAX_TOKENS[req.task];

  const r = await chat(l, messages, maxTokens, req.tier, deadline);
  if (!r.ok) return fail(await handleFailure(l, r, h, snap, hk));
  slot.n = r.tokensIn + r.tokensOut;
  let tIn = r.tokensIn, tOut = r.tokensOut, attempts = 1;
  let parsed = tryParse(schema, r.content);
  if (!parsed.ok) {
    attempts++;
    const repair: ChatMsg[] = [...messages, { role: "assistant", content: r.content.slice(0, 4000) }, { role: "user", content: repairPrompt(parsed.error) }];
    const r2 = await chat(l, repair, maxTokens, req.tier, deadline);
    if (!r2.ok) return fail(await handleFailure(l, r2, h, snap, hk));
    tIn += r2.tokensIn; tOut += r2.tokensOut;
    parsed = tryParse(schema, r2.content);
  }
  if (!parsed.ok) {
    h.quality++; health.set(hk, h);
    if (h.quality >= 2) { await setCooldown(l, "lane", 10 * 60_000, "quality", snap); h.quality = 0; }
    return fail("invalid output");
  }
  health.set(hk, { errors: 0, quality: 0 });
  const own = cdKey(l.tag, l.spec.id); // a success wipes the lane's strike history
  if (cdLocal.has(own) || snap.vals.get(own)) { cdLocal.delete(own); snap.vals.set(own, null); await d.kv.del(own).catch(() => {}); }
  return { data: parsed.data, tokensIn: tIn, tokensOut: tOut, attempts };
}

/** Turn a failed call into a cooldown (or a skip) and a short human-readable reason. */
async function handleFailure(l: Lane, f: ChatFail, h: { errors: number; quality: number }, snap: Snapshot, hk: string): Promise<string> {
  const d = D();
  switch (f.kind) {
    case "rate_limited": {
      const ms = cooldownAfter429(f.info, strikesFor(l, snap), d.now());
      if (f.info.scope === "day" && l.spec.group) { await setCooldown(l, "group", ms, "daily limit", snap); }
      await setCooldown(l, "lane", ms, f.info.scope === "day" ? "daily limit" : "rate limit", snap);
      return `rate limited (${f.info.scope})`;
    }
    case "auth": await setCooldown(l, "provider", 6 * HOUR, "key rejected", snap); return "key rejected";
    case "payment": await setCooldown(l, "provider", 6 * HOUR, "no credit", snap); return "no free credit left";
    case "forbidden": await setCooldown(l, "lane", 12 * HOUR, "not allowed", snap); return "model not allowed for this key";
    case "not_found": await setCooldown(l, "lane", 12 * HOUR, "model gone", snap); return "model not found";
    case "too_big": return "request too large for this lane";
    case "deadline": return "out of time";
    case "empty": case "bad_request": case "transient": {
      h.errors++; health.set(hk, h);
      if (h.errors >= 2) { await setCooldown(l, "lane", Math.min(60_000 * 2 ** (strikesFor(l, snap) - 1), 30 * 60_000), "errors", snap); h.errors = 0; }
      return f.kind === "transient" ? "provider error or timeout" : f.kind === "empty" ? "empty reply" : "request rejected";
    }
  }
}

// ---------- status (no secrets) ----------
export interface LaneStatus {
  id: string; provider: ProviderId; model: string; state: "ready" | "cooling" | "spent" | "off";
  usedToday: number; dailyBudget: number | null; cooldownSec?: number; reason?: string; rank: { cheap: number; deep: number };
}
export interface GatewayStatus {
  mode: "full" | "limited" | "rules_only";
  kv: { kind: "memory" | "upstash"; degraded: boolean };
  providers: Record<ProviderId, boolean>;
  lanes: LaneStatus[];
  callsLeftToday: number;
  shared: { perIp: number; global: number; globalUsed: number };
  bakedEntries: number;
  time: string;
}
/** Current capacity of the server's own (shared) keys. Safe to expose: counts and model names only. */
export async function getGatewayStatus(): Promise<GatewayStatus> {
  const d = D();
  const lanes = await buildLanes({});
  const snap = await loadSnapshot(lanes, "status");
  const providers = Object.fromEntries(PROVIDERS.map((p) => [p, lanes.some((l) => l.provider === p)])) as Record<ProviderId, boolean>;
  const seenGroups = new Set<string>();
  let left = 0, ready = 0;
  const out: LaneStatus[] = lanes.map((l) => {
    const cd = cooldownOf(l, snap);
    const used = usedToday(l, snap);
    const spent = isFinite(l.spec.rpd) && used >= l.spec.rpd;
    const state: LaneStatus["state"] = !l.model ? "off" : cd ? "cooling" : spent ? "spent" : "ready";
    if (state === "ready") {
      ready++;
      if (isFinite(l.spec.rpd) && !seenGroups.has(l.stateId)) { seenGroups.add(l.stateId); left += l.spec.rpd - used; }
    }
    return { id: l.spec.id, provider: l.provider, model: l.model ?? l.spec.model, state, usedToday: used, dailyBudget: isFinite(l.spec.rpd) ? l.spec.rpd : null, cooldownSec: cd ? Math.ceil((cd.until - snap.now) / 1000) : undefined, reason: cd?.reason, rank: l.spec.rank };
  });
  const perIp = Number(d.env.AI_DAILY_CALLS_PER_IP ?? 60), global = Number(d.env.AI_DAILY_CALLS_GLOBAL ?? 800);
  return {
    mode: ready === 0 ? "rules_only" : ready < 3 ? "limited" : "full",
    kv: { kind: d.kv.kind, degraded: d.kv.degraded }, providers, lanes: out,
    callsLeftToday: Math.max(0, Math.min(left, global - snap.globalCount)),
    shared: { perIp, global, globalUsed: snap.globalCount }, bakedEntries: bakedCount(), time: new Date(snap.now).toISOString(),
  };
}
