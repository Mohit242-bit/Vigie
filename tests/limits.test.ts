import { describe, it, expect } from "vitest";
import { classifyRateLimit, cooldownAfter429, estimateTokens, parseDuration, parseRetryAfterHeader, pickBestId } from "@/lib/llm/limits";
import { createMemoryKV, createUpstashKV } from "@/lib/llm/kv.server";
import { LANE_SPECS, pinnedSpecs, PROVIDERS } from "@/lib/llm/lanes";

const NOW = Date.UTC(2026, 11, 17, 10, 0, 0);
const MIN = 60_000, HOUR = 3_600_000;

describe("parseDuration", () => {
  it("reads provider style durations", () => {
    expect(parseDuration("34s")).toBe(34_000);
    expect(parseDuration("1.5s")).toBe(1500);
    expect(parseDuration("14m24.5s")).toBe(864_500);
    expect(parseDuration("2h3m")).toBe(2 * HOUR + 3 * MIN);
    expect(parseDuration("250ms")).toBe(250);
    expect(parseDuration("soon")).toBeUndefined();
  });
  it("reads Retry-After as seconds or as a date", () => {
    expect(parseRetryAfterHeader("12", NOW)).toBe(12_000);
    expect(parseRetryAfterHeader(new Date(NOW + 5000).toUTCString(), NOW)).toBe(5000);
    expect(parseRetryAfterHeader(null, NOW)).toBeUndefined();
    expect(parseRetryAfterHeader("garbage", NOW)).toBeUndefined();
  });
});

describe("classifyRateLimit on real provider messages", () => {
  it("Groq daily limit", () => {
    const body = JSON.stringify({ error: { message: "Rate limit reached for model `openai/gpt-oss-120b` in organization `org_x` service tier `on_demand` on requests per day (RPD): Limit 100, Used 100, Requested 1. Please try again in 14m24.5s.", code: "rate_limit_exceeded" } });
    expect(classifyRateLimit({}, body, NOW)).toEqual({ scope: "day", retryAfterMs: 864_500 });
  });
  it("Groq per-minute tokens, with a Retry-After header", () => {
    const body = "Rate limit reached ... on tokens per minute (TPM): Limit 8000, Used 6500, Requested 3000. Please try again in 1.125s.";
    expect(classifyRateLimit({ "retry-after": "2" }, body, NOW)).toEqual({ scope: "minute", retryAfterMs: 2000 });
    expect(classifyRateLimit({}, body, NOW)).toEqual({ scope: "minute", retryAfterMs: 1125 });
  });
  it("Gemini per-day quota (its retry hint is misleadingly short)", () => {
    const body = JSON.stringify([{ error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded for metric: generate_content_free_tier_requests, limit: 20, model: gemini-3.8-flash. Please retry in 34.2s.", details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }, { retryDelay: "34s" }] } }]);
    const info = classifyRateLimit({}, body, NOW);
    expect(info.scope).toBe("day");
    expect(info.retryAfterMs).toBe(34_200);
    expect(cooldownAfter429(info, 1, NOW)).toBe(10 * MIN); // floor for a spent daily budget
    expect(cooldownAfter429(info, 2, NOW)).toBe(30 * MIN);
    expect(cooldownAfter429(info, 9, NOW)).toBe(6 * HOUR);
  });
  it("Gemini per-minute quota", () => {
    const body = JSON.stringify([{ error: { code: 429, message: "Quota exceeded ... GenerateRequestsPerMinutePerProjectPerModel-FreeTier ... Please retry in 41s." } }]);
    const info = classifyRateLimit({}, body, NOW);
    expect(info).toEqual({ scope: "minute", retryAfterMs: 41_000 });
    expect(cooldownAfter429(info, 1, NOW)).toBe(41_250);
  });
  it("OpenRouter free-model daily cap: reset time comes from the error metadata", () => {
    const reset = NOW + 3 * HOUR;
    const body = JSON.stringify({ error: { message: "Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day", code: 429, metadata: { headers: { "X-RateLimit-Limit": "50", "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": String(reset) } } } });
    const info = classifyRateLimit({}, body, NOW);
    expect(info.scope).toBe("day");
    expect(info.retryAfterMs).toBe(3 * HOUR);
  });
  it("Groq reset headers when there is no Retry-After", () => {
    expect(classifyRateLimit({ "x-ratelimit-reset-requests": "1m26.4s" }, "slow down", NOW).retryAfterMs).toBe(86_400);
  });
  it("unknown 429s back off on a ladder", () => {
    const u = classifyRateLimit({}, "Too many requests", NOW);
    expect(u).toEqual({ scope: "unknown", retryAfterMs: undefined });
    expect([1, 2, 3, 4, 5].map((n) => cooldownAfter429(u, n, NOW))).toEqual([MIN, 5 * MIN, 30 * MIN, 3 * HOUR, 3 * HOUR]);
  });
  it("a daily limit with no hint waits for the next UTC midnight, capped at 6 hours", () => {
    const info = { scope: "day" as const };
    expect(cooldownAfter429(info, 1, NOW)).toBe(6 * HOUR); // 14h to midnight, capped
    expect(cooldownAfter429(info, 1, Date.UTC(2026, 11, 17, 23, 0, 0))).toBe(HOUR);
    expect(cooldownAfter429(info, 1, Date.UTC(2026, 11, 17, 23, 55, 0))).toBe(10 * MIN); // floor
  });
});

describe("helpers", () => {
  it("estimates tokens conservatively", () => { expect(estimateTokens("a".repeat(320))).toBe(100); });
  it("picks the biggest, newest id", () => {
    expect(pickBestId(["gemma-4-e4b-it", "gemma-4-31b-it", "gemma-4-26b-a4b-it"], /^gemma-4/)).toBe("gemma-4-31b-it");
    expect(pickBestId(["openai/gpt-4o-mini", "openai/gpt-5-mini", "openai/gpt-4.1-mini"], /^openai\/gpt-[\d.]+-mini$/)).toBe("openai/gpt-5-mini");
    expect(pickBestId(["a", "b"], /^z/)).toBeUndefined();
  });
});

describe("lane table sanity", () => {
  it("has unique ids, positive budgets and only free-tier providers", () => {
    const ids = LANE_SPECS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LANE_SPECS) {
      expect(PROVIDERS).toContain(l.provider);
      expect(l.rpm).toBeGreaterThan(0); expect(l.rpd).toBeGreaterThan(0); expect(l.maxRequestTokens).toBeGreaterThan(1000);
      expect(l.rank.cheap).toBeGreaterThan(0); expect(l.rank.deep).toBeGreaterThan(0);
      if (l.provider === "groq") expect(l.maxRequestTokens).toBeLessThan(l.tpm); // 8K TPM: one request must fit in a minute
    }
  });
  it("never lists a model that has no free tier", () => {
    const models = LANE_SPECS.map((l) => l.model).join(" ");
    expect(models).not.toMatch(/gemini-4-(carbon|neon|argon)|3\.1-pro|mistral|cerebras/i);
    expect(LANE_SPECS.filter((l) => l.provider === "openrouter").every((l) => l.model.endsWith(":free"))).toBe(true);
  });
  it("lets operators pin a model with env vars, and ignores junk", () => {
    const pins = pinnedSpecs({ GROQ_MODEL_DEEP: "openai/gpt-oss-120b", GEMINI_MODEL_CHEAP: "bad model!", OPENROUTER_MODEL_CHEAP: "" });
    expect(pins.map((p) => p.id)).toEqual(["pin/groq/deep"]);
    expect(pins[0].rank.deep).toBeGreaterThan(10);
  });
});

describe("kv", () => {
  it("memory kv expires keys and counts", async () => {
    let t = 1000;
    const kv = createMemoryKV(() => t);
    await kv.set("a", "1", 10);
    expect(await kv.get("a")).toBe("1");
    expect(await kv.mget(["a", "b"])).toEqual(["1", null]);
    expect(await kv.incr("n", 5)).toBe(1); expect(await kv.incr("n", 5)).toBe(2);
    t += 6000;
    expect(await kv.incr("n", 5)).toBe(1); // window restarted
    t += 10_000;
    expect(await kv.get("a")).toBeNull();
    await kv.set("x", "y", 100); await kv.del("x"); expect(await kv.get("x")).toBeNull();
  });
  it("upstash kv talks REST and falls back to memory when the service fails", async () => {
    const seen: { path: string; body: unknown }[] = [];
    let down = false;
    const fakeFetch = (async (url: string, init: RequestInit) => {
      if (down) throw new Error("network down");
      const body = JSON.parse(String(init.body));
      seen.push({ path: new URL(url).pathname, body });
      if (url.endsWith("/pipeline")) return Response.json([{ result: 7 }, { result: 1 }]);
      if (body[0] === "MGET") return Response.json({ result: ["v", null] });
      return Response.json({ result: body[0] === "GET" ? "hello" : "OK" });
    }) as unknown as typeof fetch;
    const kv = createUpstashKV("https://example.upstash.io/", "tok", () => fakeFetch);
    expect(await kv.get("k")).toBe("hello");
    expect(await kv.mget(["a", "b"])).toEqual(["v", null]);
    expect(await kv.incr("c", 60)).toBe(7);
    expect(seen.map((s) => s.path)).toEqual(["/", "/", "/pipeline"]);
    expect(kv.degraded).toBe(false);
    down = true;
    await kv.set("z", "1", 60);
    expect(await kv.get("z")).toBe("1"); // served from the local fallback
    expect(await kv.incr("c2", 60)).toBe(1);
    expect(kv.degraded).toBe(true);
  });
});
