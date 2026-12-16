// Chaos and load tests for the quota-proof gateway. A fake "internet" plays Groq, Gemini, OpenRouter and GitHub Models with scripted
// failures, a fake clock replaces real time (sleeping just advances it), and a memory KV stands in for Upstash.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { runTask, __resetGatewayState, __setGatewayDeps, getGatewayStatus, demoCacheKey, type GatewayResult } from "@/lib/llm/gateway.server";
import { __setBaked } from "@/lib/llm/baked.server";
import { createMemoryKV, type KV } from "@/lib/llm/kv.server";

const T0 = Date.UTC(2026, 11, 17, 10, 0, 0);
let clock: number;
let kv: KV;
const advance = (ms: number) => { clock += ms; };
const MIN = 60_000;

interface Call { provider: string; model: string; at: number; body: Record<string, unknown>; auth?: string }
let calls: Call[];
type Behaviour = (c: Call, nth: number) => Response | Error;
let behave: Map<string, Behaviour>;
let lists: Record<string, string[] | number>;

const J = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const chatBody = (content: unknown, finish = "stop") => ({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) }, finish_reason: finish }], usage: { prompt_tokens: 120, completion_tokens: 30 } });
const messagesOf = (c: Call) => c.body.messages as { role: string; content: string }[];
/** A correct triage answer for whatever changes the prompt contained. */
const goodFor = (c: Call) => ({ results: [...messagesOf(c).map((m) => m.content).join("\n").matchAll(/^(C\d+) \|/gm)].map((m) => ({ id: m[1], decision: "surface", category: "pricing", reason: "price up", confidence: 0.9 })) });
const ok = (c: Call) => J(chatBody(goodFor(c)));
const groqMinute = (secs = 20) => J({ error: { message: `Rate limit reached for model on tokens per minute (TPM): Limit 8000, Used 7000, Requested 2000. Please try again in ${secs}s.` } }, 429, { "retry-after": String(secs) });
const groqDaily = () => J({ error: { message: "Rate limit reached for model on requests per day (RPD): Limit 100, Used 100, Requested 1. Please try again in 14m24s." } }, 429, { "retry-after": "864" });
const timeout = () => Object.assign(new Error("timed out"), { name: "TimeoutError" });

const providerOf = (url: string) => url.includes("groq.com") ? "groq" : url.includes("generativelanguage") ? "gemini" : url.includes("openrouter") ? "openrouter" : url.includes("models.github.ai") ? "github" : "ollama";

function keys(...on: string[]) {
  const set = (name: string, p: string) => { if (on.includes(p)) process.env[name] = `key_${p}`; else delete process.env[name]; };
  set("GROQ_API_KEY", "groq"); set("GEMINI_API_KEY", "gemini"); set("OPENROUTER_API_KEY", "openrouter"); set("GITHUB_MODELS_TOKEN", "github");
  if (on.includes("ollama")) process.env.OLLAMA_BASE_URL = "http://localhost:11434/v1"; else delete process.env.OLLAMA_BASE_URL;
}
function instance(over: Partial<{ kv: KV }> = {}) {
  __resetGatewayState();
  __setGatewayDeps({ kv: over.kv ?? kv, now: () => clock, sleep: async (ms) => { advance(ms); }, env: process.env });
}

beforeEach(() => {
  clock = T0; kv = createMemoryKV(() => clock); calls = []; behave = new Map();
  lists = {
    groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b", "whisper-large-v3"],
    gemini: ["gemma-4-31b-it", "gemma-4-e4b-it", "gemini-3.5-flash-lite", "gemini-4-hydrogen"],
    openrouter: ["openai/gpt-oss-120b:free", "meta-llama/llama-3.3-70b-instruct:free", "google/gemma-3-27b-it:free", "foo/paid-model"],
    github: ["openai/gpt-4.1-mini"],
  };
  for (const k of ["GROQ_MODEL_DEEP", "GROQ_MODEL_CHEAP", "GEMINI_MODEL_DEEP", "GEMINI_MODEL_CHEAP"]) delete process.env[k];
  process.env.AI_DAILY_CALLS_PER_IP = "1000"; process.env.AI_DAILY_CALLS_GLOBAL = "100000";
  keys("groq");
  instance();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const provider = providerOf(url);
    if (!url.endsWith("/chat/completions")) {
      const l = lists[provider];
      if (typeof l === "number") return new Response("err", { status: l });
      return J(provider === "github" ? (l ?? []).map((id) => ({ id })) : { data: (l ?? []).map((id) => ({ id })) });
    }
    const body = JSON.parse(String(init!.body)) as Record<string, unknown>;
    const call: Call = { provider, model: String(body.model), at: clock, body, auth: (init!.headers as Record<string, string>).Authorization };
    calls.push(call);
    const nth = calls.filter((c) => c.provider === provider && c.model === call.model).length;
    const b = behave.get(`${provider}/${call.model}`) ?? behave.get(`${provider}/*`) ?? behave.get("*");
    const r = b ? b(call, nth) : ok(call);
    if (r instanceof Error) throw r;
    return r;
  }));
});
afterEach(() => vi.unstubAllGlobals());

const change = (i: number, size = 40) => ({ alias: `C${i}`, rival: "Cursor", sourceType: "pricing", signals: `Pro $${20 + i} -> $${24 + i}`, before: `Pro $${20 + i} ` + "x".repeat(size), after: `Pro $${24 + i} ` + "y".repeat(size), prescore: 8, categoryHint: "pricing" as const });
const triageInput = (seed: number, n = 1, size = 40) => ({
  founder: { startupName: "X", oneLiner: `variant ${seed}`, sectorTags: ["ai"], rivalNames: ["Cursor"] },
  changes: Array.from({ length: n }, (_, k) => change(k + 1, size)),
});
const run = (seed: number, o: { tier?: "cheap" | "deep"; n?: number; size?: number; ip?: string; byok?: Record<string, string>; demo?: boolean; providerOrder?: never } = {}) =>
  runTask({ task: "triage", tier: o.tier ?? "deep", input: triageInput(seed, o.n ?? 1, o.size ?? 40), ip: o.ip ?? "9.9.9.9", byok: o.byok, demo: o.demo, providerOrder: o.providerOrder });
const callsTo = (model: string) => calls.filter((c) => c.model === model).length;
const modelOf = (r: GatewayResult) => (r.ok ? r.meta.model : "FAILED");

describe("cooldowns learned from 429s", () => {
  it("a per-minute 429 cools the lane, so the next requests do not waste calls on it, and it comes back afterwards", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => groqMinute(20));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    expect(callsTo("openai/gpt-oss-120b")).toBe(1);
    expect(modelOf(await run(2))).toBe("qwen/qwen3.8-27b");
    expect(callsTo("openai/gpt-oss-120b")).toBe(1); // not retried while cooling
    advance(25_000);
    behave.delete("groq/openai/gpt-oss-120b");
    expect(modelOf(await run(3))).toBe("openai/gpt-oss-120b");
  });

  it("a spent daily budget on one Groq model leaves its siblings usable and is remembered for ~15 minutes", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => groqDaily());
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    advance(5 * MIN);
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(1);
    advance(11 * MIN);
    behave.delete("groq/openai/gpt-oss-120b");
    expect(modelOf(await run(3))).toBe("openai/gpt-oss-120b");
  });

  it("OpenRouter's account-wide daily cap cools every :free lane at once", async () => {
    keys("openrouter"); instance();
    const reset = clock + 3 * 3_600_000;
    behave.set("openrouter/*", () => J({ error: { message: "Rate limit exceeded: free-models-per-day", code: 429, metadata: { headers: { "X-RateLimit-Reset": String(reset) } } } }, 429));
    const r1 = await run(1);
    expect(r1).toMatchObject({ ok: false, error: "all_providers_failed", fallback: "rules" });
    expect(calls).toHaveLength(1); // the other :free lanes were not even tried
    const r2 = await run(2);
    expect(calls).toHaveLength(1);
    expect(r2.ok === false && r2.retryAfterSec).toBeGreaterThan(3600);
  });

  it("402 (no credit) switches a provider off for hours but the others keep serving", async () => {
    keys("groq", "openrouter"); instance();
    behave.set("groq/*", () => groqDaily());
    behave.set("openrouter/*", () => J({ error: { message: "insufficient credits" } }, 402));
    const r1 = await run(1);
    expect(r1.ok).toBe(false);
    const orCalls = calls.filter((c) => c.provider === "openrouter").length;
    expect(orCalls).toBe(1);
    await run(2);
    expect(calls.filter((c) => c.provider === "openrouter")).toHaveLength(1);
  });

  it("401 on one provider's key disables only that provider", async () => {
    keys("groq", "gemini"); instance();
    behave.set("gemini/*", () => J({ error: "bad key" }, 401));
    expect(modelOf(await run(1))).toBe("openai/gpt-oss-120b");
    expect(calls.filter((c) => c.provider === "gemini")).toHaveLength(1);
    await run(2);
    expect(calls.filter((c) => c.provider === "gemini")).toHaveLength(1);
  });

  it("404 (model removed) parks the lane for hours instead of failing every request", async () => {
    behave.set("groq/*", () => J({ error: "model_not_found" }, 404));
    const r1 = await run(1);
    expect(r1.ok).toBe(false);
    expect(calls).toHaveLength(3); // one probe per Groq lane
    await run(2);
    expect(calls).toHaveLength(3);
  });

  it("cooldowns survive a restart (another instance sharing the KV does not retry a cooled lane)", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => groqDaily());
    await run(1);
    instance(); // new process, same KV
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(1);
  });

  it("when every lane is spent it answers fast with a rules fallback and says when to come back", async () => {
    behave.set("groq/*", () => groqDaily());
    const r = await run(1);
    expect(r).toMatchObject({ ok: false, error: "all_providers_failed", fallback: "rules" });
    expect(r.ok === false && r.retryAfterSec).toBeGreaterThan(800);
    expect(r.ok === false && r.detail).toMatch(/groq\/gpt-oss-120b/);
    expect(calls).toHaveLength(3);
    await run(2);
    expect(calls).toHaveLength(3); // no wasted calls once everything is known to be spent
  });

  it("waits a few seconds for a lane that is about to come back instead of failing", async () => {
    behave.set("groq/*", (_c, nth) => (nth === 1 ? groqMinute(3) : ok(_c)));
    const before = clock;
    const r = await run(1);
    expect(r.ok).toBe(true);
    expect(clock - before).toBeGreaterThanOrEqual(3000);
    expect(clock - before).toBeLessThan(8000);
  });

  it("BYOK keys have their own cooldown state, separate from the shared key", async () => {
    behave.set("groq/*", (c) => (c.auth === "Bearer key_groq" ? groqDaily() : ok(c)));
    expect((await run(1)).ok).toBe(false); // shared key is spent
    const mine = await run(2, { byok: { groq: "gsk_mine" } });
    expect(mine.ok).toBe(true);
    expect(calls.at(-1)!.auth).toBe("Bearer gsk_mine");
  });
});

describe("failures that are not rate limits", () => {
  it("a 5xx is retried once, then the next lane answers; repeated failures trip the breaker", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => J({ error: "overloaded" }, 503));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    expect(callsTo("openai/gpt-oss-120b")).toBe(2);
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(4);
    await run(3);
    expect(callsTo("openai/gpt-oss-120b")).toBe(4); // breaker open
  });

  it("a network error is retried once; a timeout is not retried (the provider is slow, not blipping)", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => new Error("ECONNRESET"));
    await run(1);
    expect(callsTo("openai/gpt-oss-120b")).toBe(2);
    behave.set("groq/openai/gpt-oss-120b", () => timeout());
    behave.set("groq/qwen/qwen3.8-27b", () => timeout());
    clock += 3_600_000; // forget the breaker from the first part
    calls = []; instance();
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(1);
  });

  it("invalid JSON gets one repair call, then the next lane takes over; two bad runs park the lane", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => J(chatBody("sorry, here is some prose")));
    const r1 = await run(1);
    expect(modelOf(r1)).toBe("qwen/qwen3.8-27b");
    expect(callsTo("openai/gpt-oss-120b")).toBe(2); // original + repair
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(4);
    await run(3);
    expect(callsTo("openai/gpt-oss-120b")).toBe(4); // parked for 10 minutes
    advance(11 * MIN);
    await run(4);
    expect(callsTo("openai/gpt-oss-120b")).toBe(6);
  });

  it("schema-invalid JSON (wrong fields) also counts as bad output", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => J(chatBody({ results: [{ id: "C1", decision: "maybe" }] })));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
  });

  it("a truncated reply (finish_reason=length) is retried with double the token budget", async () => {
    behave.set("groq/openai/gpt-oss-120b", (c, nth) => (nth === 1 ? J(chatBody('{"results":[', "length")) : ok(c)));
    const r = await run(1);
    expect(modelOf(r)).toBe("openai/gpt-oss-120b");
    const [first, second] = calls.filter((c) => c.model === "openai/gpt-oss-120b");
    expect(second.body.max_tokens).toBe((first.body.max_tokens as number) * 2);
  });

  it("strips <think> blocks and code fences from reasoning models", async () => {
    behave.set("groq/*", (c) => J(chatBody("<think>let me see... {not json}</think>\n```json\n" + JSON.stringify(goodFor(c)) + "\n```")));
    expect((await run(1)).ok).toBe(true);
  });

  it("learns that a model rejects the system role, folds it into the user message, and remembers", async () => {
    process.env.GROQ_MODEL_DEEP = "qwen/qwen3.8-27b"; instance();
    behave.set("groq/qwen/qwen3.8-27b", (c) => (messagesOf(c).some((m) => m.role === "system") ? J({ error: { message: "System role is not supported for this model" } }, 400) : ok(c)));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    const mine = calls.filter((c) => c.model === "qwen/qwen3.8-27b");
    expect(mine).toHaveLength(2);
    expect(messagesOf(mine[1]).every((m) => m.role !== "system")).toBe(true);
    expect(messagesOf(mine[1])[0].content).toMatch(/Vigie/); // the instructions survived
    await run(2);
    expect(calls.filter((c) => c.model === "qwen/qwen3.8-27b")).toHaveLength(3); // no second rejected call
  });

  it("learns that a model rejects JSON mode and stops sending response_format", async () => {
    process.env.GROQ_MODEL_DEEP = "qwen/qwen3.8-27b"; instance();
    behave.set("groq/qwen/qwen3.8-27b", (c) => (c.body.response_format ? J({ error: { message: "response_format json_object is not supported" } }, 400) : ok(c)));
    await run(1); await run(2);
    const mine = calls.filter((c) => c.model === "qwen/qwen3.8-27b");
    expect(mine.map((c) => !!c.body.response_format)).toEqual([true, false, false]);
  });

  it("learns that a model rejects reasoning_effort", async () => {
    behave.set("groq/openai/gpt-oss-120b", (c) => (c.body.reasoning_effort ? J({ error: { message: "reasoning_effort is not supported for this model" } }, 400) : ok(c)));
    await run(1); await run(2);
    expect(calls.filter((c) => c.model === "openai/gpt-oss-120b").map((c) => !!c.body.reasoning_effort)).toEqual([true, false, false]);
  });

  it("an unknown 400 never loops: it fails the lane and moves on", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => J({ error: { message: "weird" } }, 400));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    expect(callsTo("openai/gpt-oss-120b")).toBe(1);
  });

  it("an empty reply counts as a failure, not as a result", async () => {
    behave.set("groq/openai/gpt-oss-120b", () => J(chatBody("")));
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
  });

  it("model discovery failing does not matter for lanes with a known model id", async () => {
    lists.groq = 500; lists.gemini = 500; keys("groq", "gemini"); instance();
    expect((await run(1)).ok).toBe(true);
  });

  it("a provider whose model list has none of our free models is skipped without crashing", async () => {
    lists.openrouter = ["foo/paid-model", "bar/other"]; keys("openrouter"); instance();
    const r = await run(1);
    expect(r).toMatchObject({ ok: false, fallback: "rules" });
    expect(calls).toHaveLength(0);
  });
});

describe("fitting small free windows", () => {
  it("never sends a request to a lane whose window it cannot fit (Groq allows ~8K tokens a minute)", async () => {
    keys("groq", "gemini"); instance();
    const r = await run(1, { tier: "cheap", n: 20, size: 600 });
    expect(r.ok).toBe(true);
    expect(calls.every((c) => c.provider === "gemini")).toBe(true);
  });

  it("splits an oversized triage batch in two when only small-window lanes exist, and merges the answers", async () => {
    const r = await run(1, { tier: "cheap", n: 20, size: 600 });
    expect(r.ok).toBe(true);
    const ids = r.ok ? (r.data as { results: { id: string }[] }).results.map((x) => x.id) : [];
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(calls.every((c) => c.provider === "groq")).toBe(true);
  });

  it("paces tokens per minute: two big requests in one minute do not both go to the same Groq lane", async () => {
    process.env.GROQ_MODEL_DEEP = "openai/gpt-oss-120b"; instance();
    await run(1, { n: 8, size: 300 });
    await run(2, { n: 8, size: 300 });
    const perLane = new Map<string, number>();
    for (const c of calls) perLane.set(c.model, (perLane.get(c.model) ?? 0) + 1);
    expect(Math.max(...perLane.values())).toBeLessThanOrEqual(2);
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe("caches and single flight", () => {
  it("identical in-flight requests share one upstream call", async () => {
    const rs = await Promise.all(Array.from({ length: 6 }, () => run(1)));
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(rs.filter((r) => r.ok && r.meta.source === "coalesced").length).toBe(5);
  });

  it("the second identical request is served from memory", async () => {
    await run(1);
    const r = await run(1);
    expect(r.ok && r.meta.source).toBe("memory");
    expect(calls).toHaveLength(1);
  });

  it("pre-baked demo answers cost no calls, and only for demo requests", async () => {
    const input = triageInput(7);
    const key = (await demoCacheKey("triage", "deep", input))!;
    const baked = { results: [{ id: "C1", decision: "surface", category: "pricing", reason: "baked", confidence: 0.8 }] };
    __setBaked({ [key]: { data: baked, meta: { provider: "groq", model: "openai/gpt-oss-120b", tokensIn: 900, tokensOut: 100 }, bakedAt: "2026-12-17" } });
    const r = await run(7, { demo: true });
    expect(r.ok && r.meta).toMatchObject({ source: "baked", cached: true, model: "openai/gpt-oss-120b", tokensIn: 900 });
    expect(calls).toHaveLength(0);
    await run(7, { demo: false });
    expect(calls).toHaveLength(1); // a real user's request never reads the demo bake
    __setBaked({});
  });

  it("the baked key ignores timestamps and few-shot memory but not the content", async () => {
    const a = { founder: { startupName: "X", oneLiner: "y", icpText: "z" }, rival: "R", sourceType: "pricing", fromAt: "2026-01-01", toAt: "2026-01-08", signals: "s", recent: ["old"], librarySuggestions: [], before: "b", after: "a", libraryKey: "k", icpTerms: "t", addedLines: [], evidenceCandidates: [] };
    const k1 = await demoCacheKey("analyze", "deep", a);
    expect(await demoCacheKey("analyze", "deep", { ...a, fromAt: "2027-05-05", toAt: "2027-05-12", recent: [] })).toBe(k1);
    expect(await demoCacheKey("analyze", "deep", { ...a, after: "different" })).not.toBe(k1);
    expect(await demoCacheKey("analyze", "cheap", a)).not.toBe(k1);
    expect(await demoCacheKey("analyze", "deep", { nope: 1 })).toBeNull();
  });

  it("demo answers computed once are shared with every later visitor through the KV", async () => {
    await run(5, { demo: true });
    expect(calls).toHaveLength(1);
    instance(); // another server instance, same KV
    const r = await run(5, { demo: true });
    expect(r.ok && r.meta.source).toBe("shared");
    expect(calls).toHaveLength(1);
    instance();
    await run(5, { demo: false }); // private requests never read or write the shared cache
    expect(calls).toHaveLength(2);
  });
});

describe("budgets", () => {
  it("per-IP and global daily budgets stop shared-key use, per IP, while BYOK still works", async () => {
    process.env.AI_DAILY_CALLS_PER_IP = "2";
    expect((await run(1, { ip: "1.1.1.1" })).ok).toBe(true);
    expect((await run(2, { ip: "1.1.1.1" })).ok).toBe(true);
    expect(await run(3, { ip: "1.1.1.1" })).toMatchObject({ ok: false, error: "budget_exhausted" });
    expect((await run(3, { ip: "2.2.2.2" })).ok).toBe(true);
    expect((await run(4, { ip: "1.1.1.1", byok: { groq: "gsk_mine" } })).ok).toBe(true);
    process.env.AI_DAILY_CALLS_GLOBAL = "3";
    expect(await run(5, { ip: "3.3.3.3" })).toMatchObject({ ok: false, error: "budget_exhausted" });
  });

  it("budgets reset on the next UTC day", async () => {
    process.env.AI_DAILY_CALLS_PER_IP = "1";
    expect((await run(1)).ok).toBe(true);
    expect((await run(2)).ok).toBe(false);
    advance(15 * 3_600_000);
    expect((await run(3)).ok).toBe(true);
  });

  it("cache hits and demo bakes never spend budget", async () => {
    process.env.AI_DAILY_CALLS_PER_IP = "1";
    await run(1);
    for (let i = 0; i < 5; i++) expect((await run(1)).ok).toBe(true);
  });

  it("each lane stops at its own soft daily budget before the provider would block it", async () => {
    let n = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 400 && n < 400; i++) { const r = await run(i, { tier: "deep" }); n++; if (r.ok) seen.add(r.meta.model); else break; advance(8_000); }
    for (const m of ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"]) expect(callsTo(m)).toBeLessThanOrEqual(95 + 2);
    expect(calls.length).toBeLessThanOrEqual(3 * 97);
  });
});

describe("provider selection", () => {
  it("honours an explicit provider allowlist", async () => {
    keys("groq", "gemini"); instance();
    await runTask({ task: "triage", tier: "cheap", input: triageInput(1), providerOrder: ["gemini"] });
    expect(calls.every((c) => c.provider === "gemini")).toBe(true);
  });

  it("prefers the high-volume Gemma lane for cheap work and a reasoning lane for deep work", async () => {
    keys("groq", "gemini"); instance();
    const cheap = await run(1, { tier: "cheap" });
    expect(cheap.ok && cheap.meta.lane).toBe("gemini/gemma-4");
    expect(cheap.ok && cheap.meta.model).toBe("gemma-4-31b-it");
    const deep = await run(2, { tier: "deep" });
    expect(deep.ok && deep.meta.lane).toBe("gemini/4-hydrogen");
  });

  it("Gemma lanes get the system prompt folded in and no JSON mode, and no temperature for Gemini models", async () => {
    keys("gemini"); instance();
    await run(1, { tier: "cheap" });
    const g = calls[0];
    expect(g.model).toBe("gemma-4-31b-it");
    expect(messagesOf(g).every((m) => m.role !== "system")).toBe(true);
    expect(g.body.response_format).toBeUndefined();
    expect(g.body.temperature).toBeUndefined();
  });

  it("spreads load as headroom shrinks instead of burning one lane to zero first", async () => {
    keys("gemini"); instance();
    for (let i = 0; i < 60; i++) { await run(i, { tier: "deep" }); advance(20_000); }
    const lanes = new Set(calls.map((c) => c.model));
    expect(lanes.size).toBeGreaterThan(1);
  });

  it("uses a local Ollama model first when one is configured", async () => {
    lists.ollama = ["qwen2.5:7b", "gpt-oss:20b"] as never;
    keys("groq", "ollama"); instance();
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("11434")) {
        if (url.endsWith("/api/tags")) return J({ models: [{ name: "qwen2.5:7b" }, { name: "gpt-oss:20b" }] });
        const body = JSON.parse(String(init!.body)); const c: Call = { provider: "ollama", model: body.model, at: clock, body };
        calls.push(c); return ok(c);
      }
      return J({}, 500);
    }));
    const r = await run(1, { tier: "deep" });
    expect(r.ok && r.meta.provider).toBe("ollama");
    expect(r.ok && r.meta.model).toBe("gpt-oss:20b");
  });
});

describe("KV outage", () => {
  it("keeps serving when the shared store is down (state falls back to this process)", async () => {
    const down = (): never => { throw new Error("kv down"); };
    const broken: KV = { kind: "upstash", degraded: true, get: async () => down(), mget: async () => down(), set: async () => down(), del: async () => down(), incr: async () => down() };
    instance({ kv: broken });
    behave.set("groq/openai/gpt-oss-120b", () => groqDaily());
    expect(modelOf(await run(1))).toBe("qwen/qwen3.8-27b");
    await run(2);
    expect(callsTo("openai/gpt-oss-120b")).toBe(1); // in-process cooldown still protects the quota
  });
});

describe("status endpoint data", () => {
  it("reports lanes, usage and cooldowns without leaking keys", async () => {
    keys("groq", "gemini"); instance();
    behave.set("gemini/*", () => J({ error: "bad key" }, 401)); // push the deep request down to Groq
    behave.set("groq/openai/gpt-oss-120b", () => groqDaily());
    await run(1);
    const s = await getGatewayStatus();
    expect(s.mode).toBe("limited"); // Gemini is off, two Groq lanes remain
    expect(s.lanes.find((l) => l.id === "gemini/4-hydrogen")).toMatchObject({ state: "cooling", reason: "key rejected" });
    expect(s.providers).toMatchObject({ groq: true, gemini: true, openrouter: false });
    const g = s.lanes.find((l) => l.id === "groq/gpt-oss-120b")!;
    expect(g).toMatchObject({ state: "cooling", reason: "daily limit" });
    expect(g.cooldownSec).toBeGreaterThan(800);
    expect(s.callsLeftToday).toBe(94 + 95); // qwen (one used) + gpt-oss-20b
    expect(JSON.stringify(s)).not.toMatch(/key_groq|key_gemini/);
  });

  it("says rules_only when nothing is configured or everything is spent", async () => {
    keys(); instance();
    expect((await getGatewayStatus()).mode).toBe("rules_only");
    keys("groq"); instance();
    behave.set("groq/*", () => groqDaily());
    await run(1);
    const s = await getGatewayStatus();
    expect(s.mode).toBe("rules_only");
    expect(s.callsLeftToday).toBe(0);
  });
});

// A fake internet that enforces the providers' real free-tier limits, to prove the gateway's own budgets keep it under them.
describe("load: stays inside the real free-tier limits", () => {
  const REAL: Record<string, { rpm: number; rpd: number }> = {
    "groq/openai/gpt-oss-120b": { rpm: 10, rpd: 100 }, "groq/openai/gpt-oss-20b": { rpm: 10, rpd: 100 }, "groq/qwen/qwen3.8-27b": { rpm: 10, rpd: 100 },
    "gemini/gemma-4-31b-it": { rpm: 30, rpd: 14_400 }, "gemini/gemini-3.5-flash-lite": { rpm: 15, rpd: 500 }, "gemini/gemini-3.1-flash-lite": { rpm: 15, rpd: 500 },
    "gemini/gemini-2.5-flash-lite": { rpm: 15, rpd: 500 }, "gemini/gemini-4-hydrogen": { rpm: 5, rpd: 20 }, "gemini/gemini-3.8-flash": { rpm: 5, rpd: 20 },
    "gemini/gemini-3.6-flash": { rpm: 5, rpd: 20 }, "gemini/gemini-3-flash-preview": { rpm: 5, rpd: 20 },
  };
  const OR_REAL = { rpm: 20, rpd: 50 };
  let violations: string[];
  const stamps = new Map<string, number[]>();
  const used = new Map<string, number>();
  function installRealLimits() {
    violations = []; stamps.clear(); used.clear(); behave.clear();
    behave.set("*", (c) => {
      const isOr = c.provider === "openrouter";
      const id = isOr ? "openrouter" : `${c.provider}/${c.model}`;
      const lim = isOr ? OR_REAL : REAL[id];
      if (!lim) return ok(c);
      const w = (stamps.get(id) ?? []).filter((t) => c.at - t < MIN); w.push(c.at); stamps.set(id, w);
      const day = (used.get(id) ?? 0) + 1; used.set(id, day);
      if (w.length > lim.rpm || day > lim.rpd) { violations.push(`${id} rpm=${w.length} day=${day}`); return groqDaily(); }
      return ok(c);
    });
  }

  it("a day of heavy judge traffic on every free provider never trips a provider limit", async () => {
    keys("groq", "gemini", "openrouter"); instance(); installRealLimits();
    let okCount = 0, rules = 0;
    for (let i = 0; i < 1500; i++) {
      const r = await run(i, { tier: i % 3 === 0 ? "deep" : "cheap", ip: `10.0.${i % 50}.1` });
      if (r.ok) okCount++; else rules++;
      advance(1500 + (i % 7) * 400);
    }
    expect(violations).toEqual([]);
    expect(okCount).toBeGreaterThan(1000);
    expect(okCount + rules).toBe(1500);
  });

  it("Groq alone survives a burst of concurrent users: it degrades to rules, it does not error or exceed 10 RPM", async () => {
    keys("groq"); instance(); installRealLimits();
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => run(i, { tier: "cheap", ip: `7.7.${i}.1` })));
    expect(violations).toEqual([]);
    expect(results.filter((r) => r.ok).length).toBeGreaterThanOrEqual(10);
    for (const r of results) if (!r.ok) expect(r.fallback).toBe("rules");
  });

  it("Groq alone, a whole day: serves until its three 100-request budgets are spent, then says rules-only", async () => {
    keys("groq"); instance(); installRealLimits();
    let okCount = 0;
    for (let i = 0; i < 500; i++) { const r = await run(i, { tier: "deep", ip: `8.8.${i % 40}.1` }); if (r.ok) okCount++; advance(7000); }
    expect(violations).toEqual([]);
    expect(okCount).toBeGreaterThan(250);
    expect(okCount).toBeLessThanOrEqual(3 * 100);
  });
});
