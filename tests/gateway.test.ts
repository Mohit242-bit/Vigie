import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { runTask, __resetGatewayState, pickModel, stripCodeFences } from "@/lib/llm/gateway.server";
import { OUTPUT_SCHEMAS } from "@/lib/llm/schemas";
import { rulesFor } from "@/lib/llm/rules";

const triageInput = {
  founder: { startupName: "X", oneLiner: "y", sectorTags: ["ai"], rivalNames: ["Cursor"] },
  changes: [{ alias: "C1", rival: "Cursor", sourceType: "pricing", signals: "Pro $20 -> $24", before: "Pro $20", after: "Pro $24", prescore: 8, categoryHint: "pricing" as const }],
};
const goodTriage = { results: [{ id: "C1", decision: "surface", category: "pricing", reason: "price up", confidence: 0.9 }] };
const chatBody = (content: unknown) => ({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) }, finish_reason: "stop" }], usage: { prompt_tokens: 100, completion_tokens: 20 } });
const j = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });

let calls: { url: string; body?: Record<string, unknown> }[];
function mockFetch(handler: (url: string, body?: Record<string, unknown>) => Response) {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ url, body });
    return handler(url, body);
  }));
}
const groqModels = { data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }, { id: "qwen/qwen3.8-27b" }, { id: "whisper-large-v3" }] };

beforeEach(() => {
  __resetGatewayState();
  process.env.GROQ_API_KEY = "gsk_test"; delete process.env.GEMINI_API_KEY;
  delete process.env.OPENROUTER_API_KEY; delete process.env.OLLAMA_BASE_URL; delete process.env.GITHUB_MODELS_TOKEN;
  process.env.AI_DAILY_CALLS_PER_IP = "40"; process.env.AI_DAILY_CALLS_GLOBAL = "300";
});
afterEach(() => vi.unstubAllGlobals());

describe("gateway", () => {
  it("picks cheap/deep models and ignores non-chat models", () => {
    const ids = groqModels.data.map((m) => m.id);
    expect(pickModel("groq", "cheap", ids)).toBe("openai/gpt-oss-20b");
    expect(pickModel("groq", "deep", ids)).toBe("openai/gpt-oss-120b");
    expect(pickModel("groq", "deep", ["llama-3.1-8b-instant", "whisper-large-v3"])).toBeUndefined(); // not on the free plan: never guessed
    expect(pickModel("gemini", "cheap", ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-image"])).toBe("gemini-2.5-flash-lite");
    expect(pickModel("gemini", "deep", ["gemini-2.5-flash-lite", "gemini-3.8-flash", "gemini-4-carbon"])).toBe("gemini-3.8-flash"); // carbon has no free tier
    expect(pickModel("gemini", "cheap", ["gemma-4-e4b-it", "gemma-4-31b-it", "gemini-3.5-flash-lite"])).toBe("gemma-4-31b-it");
    expect(pickModel("openrouter", "deep", ["x/y:paid", "openai/gpt-oss-120b:free"])).toBe("openai/gpt-oss-120b:free");
    expect(pickModel("openrouter", "deep", ["x/y:paid"])).toBeUndefined();
    expect(pickModel("ollama", "cheap", ["my-custom:3b"])).toBe("my-custom:3b"); // a local model is always free
  });
  it("strips code fences and prose", () => {
    expect(stripCodeFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripCodeFences('Sure! {"a":1} hope that helps')).toBe('{"a":1}');
  });
  it("returns valid JSON from the first provider", async () => {
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j(chatBody(goodTriage))));
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.meta.provider).toBe("groq"); expect(r.meta.model).toBe("openai/gpt-oss-20b"); expect(r.meta.tokensIn).toBe(100); expect(r.meta.lane).toBe("groq/gpt-oss-20b"); }
    const chatCall = calls.find((c) => c.url.endsWith("/chat/completions"))!;
    expect(chatCall.body!.response_format).toEqual({ type: "json_object" });
    expect(String((chatCall.body!.messages as { content: string }[])[0].content)).toMatch(/JSON/);
  });
  it("adds reasoning_effort only for gpt-oss", async () => {
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j(chatBody(goodTriage))));
    await runTask({ task: "triage", tier: "deep", input: triageInput });
    expect(calls.find((c) => c.url.endsWith("/chat/completions"))!.body!.reasoning_effort).toBe("medium");
  });
  it("429 on every Groq lane falls through to Gemini", async () => {
    process.env.GEMINI_API_KEY = "gem_test";
    mockFetch((url) => {
      if (url.includes("groq")) return url.endsWith("/models") ? j(groqModels) : j({ error: "slow" }, 429, { "retry-after": "60" });
      return url.endsWith("/models") ? j({ data: [{ id: "models/gemma-4-31b-it" }] }) : j(chatBody(goodTriage));
    });
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(r.ok && r.meta.provider).toBe("gemini");
  });
  it("invalid JSON → repair call → success", async () => {
    let n = 0;
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j(chatBody(++n === 1 ? "not json at all" : goodTriage))));
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(r.ok && r.meta.attempts).toBe(2);
    const second = calls.filter((c) => c.url.endsWith("/chat/completions"))[1].body!.messages as { content: string }[];
    expect(second.at(-1)!.content).toMatch(/not valid/);
  });
  it("retries without response_format when the provider rejects it", async () => {
    let n = 0;
    mockFetch((url) => {
      if (url.endsWith("/models")) return j(groqModels);
      return ++n === 1 ? new Response("response_format json_object unsupported", { status: 400 }) : j(chatBody(goodTriage));
    });
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(r.ok).toBe(true);
    expect(calls.filter((c) => c.url.endsWith("/chat/completions"))[1].body!.response_format).toBeUndefined();
  });
  it("all providers fail → fallback rules", async () => {
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j({ error: "boom" }, 401)));
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(r).toMatchObject({ ok: false, error: "all_providers_failed", fallback: "rules" });
  });
  it("cache hit skips the network", async () => {
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j(chatBody(goodTriage))));
    await runTask({ task: "triage", tier: "cheap", input: triageInput });
    const before = calls.length;
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput });
    expect(calls.length).toBe(before);
    expect(r.ok && r.meta.cached).toBe(true);
  });
  it("budget exhausted for shared keys, but BYOK still works", async () => {
    process.env.AI_DAILY_CALLS_PER_IP = "0";
    mockFetch((url) => (url.endsWith("/models") ? j(groqModels) : j(chatBody(goodTriage))));
    expect(await runTask({ task: "triage", tier: "cheap", input: triageInput, ip: "1.1.1.1" })).toMatchObject({ ok: false, error: "budget_exhausted" });
    const r = await runTask({ task: "triage", tier: "cheap", input: triageInput, ip: "1.1.1.1", byok: { groq: "gsk_mine" } });
    expect(r.ok).toBe(true);
    expect((calls.at(-1) as { url: string }).url).toContain("groq");
  });
  it("rejects invalid input without calling out", async () => {
    mockFetch(() => j({}));
    expect(await runTask({ task: "triage", tier: "cheap", input: { nope: 1 } })).toMatchObject({ ok: false, error: "invalid_input" });
    expect(calls).toHaveLength(0);
  });
  it("no keys configured → all_providers_failed (rules fallback)", async () => {
    delete process.env.GROQ_API_KEY; delete process.env.GEMINI_API_KEY;
    mockFetch(() => j({}));
    expect(await runTask({ task: "triage", tier: "cheap", input: triageInput })).toMatchObject({ ok: false, fallback: "rules" });
  });
});

describe("rules-only fallbacks are schema-valid", () => {
  it("triage", () => expect(OUTPUT_SCHEMAS.triage.safeParse(rulesFor("triage", triageInput)).success).toBe(true));
  it("analyze", () => {
    const input = { founder: { startupName: "X", oneLiner: "y", icpText: "devtools" }, rival: "Cursor", sourceType: "pricing", fromAt: "a", toAt: "b", signals: "Pro: $20 → $24/month (+20%)",
      recent: [], librarySuggestions: [], before: "Pro $20", after: "Pro $24", libraryKey: "pricing_up", icpTerms: "devtools|ai", addedLines: ["Pro $24 / month for individuals"], evidenceCandidates: [] };
    const out = rulesFor("analyze", input);
    expect(OUTPUT_SCHEMAS.analyze.safeParse(out).success).toBe(true);
  });
  it("icpRubric", () => {
    const out = rulesFor("icpRubric", { productDescription: "AI code review", icpText: "Seed-stage fintech companies with 5-50 engineers that use GitHub and Python" });
    expect(OUTPUT_SCHEMAS.icpRubric.safeParse(out).success).toBe(true);
    expect(JSON.stringify(out)).toMatch(/fintech/);
  });
  it("opener, accountExtract, oppExtract", () => {
    expect(OUTPUT_SCHEMAS.opener.safeParse(rulesFor("opener", { oneLiner: "AI review", company: "Acme", evidence: ["Hiring QA engineer"] })).success).toBe(true);
    expect(OUTPUT_SCHEMAS.accountExtract.safeParse(rulesFor("accountExtract", { oneLiner: "x", posts: [{ alias: "A1", company: "Acme", text: "t" }] })).success).toBe(true);
    expect(OUTPUT_SCHEMAS.oppExtract.safeParse(rulesFor("oppExtract", {})).success).toBe(true);
  });
});
