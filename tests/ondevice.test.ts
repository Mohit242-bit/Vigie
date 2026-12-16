// The on-device lane (Chrome's built-in model) against a fake LanguageModel that behaves like the Prompt API: availability states,
// constrained decoding, context accounting, sessions that must be destroyed. Also the client's order: cloud → on-device → rules.
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { constraintFor, downloadOnDeviceModel, onDeviceStatus, runOnDevice } from "@/lib/llm/ondevice";
import { callLLM } from "@/lib/llm/client";
import { getDB } from "@/lib/db";
import { DEFAULT_AI, saveAISettings } from "@/lib/settings";
import type { TriageIn, TriageOut } from "@/lib/llm/schemas";

interface Fake {
  status?: string; replies: (string | Error)[]; rejectConstraint?: boolean;
  window?: number; perChange?: number;
}
function fakeChrome(f: Fake) {
  const prompts: { text: string; constraint?: object }[] = [];
  const systems: string[] = [];
  let destroyed = 0;
  const replies = [...f.replies];
  const LanguageModel = {
    availability: vi.fn(async () => f.status ?? "available"),
    create: vi.fn(async (o: { initialPrompts?: { role: string; content: string }[]; monitor?: (m: EventTarget) => void }) => {
      if (o.initialPrompts) systems.push(o.initialPrompts[0].content);
      if (o.monitor) { const t = new EventTarget(); o.monitor(t); t.dispatchEvent(Object.assign(new Event("downloadprogress"), { loaded: 0.5 })); }
      return {
        contextWindow: f.window, contextUsage: 0,
        measureContextUsage: f.window ? async (t: string) => (t.match(/\bC\d+ \|/g) ?? []).length * (f.perChange ?? 1000) : undefined,
        prompt: async (text: string, p?: { responseConstraint?: object }) => {
          prompts.push({ text, constraint: p?.responseConstraint });
          if (p?.responseConstraint && f.rejectConstraint) throw Object.assign(new Error("schema not supported"), { name: "NotSupportedError" });
          const r = replies.shift();
          if (r instanceof Error) throw r;
          return r ?? "";
        },
        destroy: () => { destroyed++; },
      };
    }),
  };
  vi.stubGlobal("LanguageModel", LanguageModel);
  return { LanguageModel, prompts, systems, destroyed: () => destroyed };
}

const change = (n: number) => ({ alias: `C${n}`, rival: "Ledgerly", sourceType: "pricing", signals: "price", before: "Pro $19 / month", after: "Pro $24 / month", prescore: 4, categoryHint: "pricing" as const });
const triageIn = (n: number): TriageIn => ({ founder: { startupName: "Billfold", oneLiner: "Invoicing", sectorTags: ["fintech"], rivalNames: ["Ledgerly"] }, changes: Array.from({ length: n }, (_, i) => change(i + 1)) });
const answer = (...ids: number[]) => JSON.stringify({ results: ids.map((i) => ({ id: `C${i}`, decision: "surface", category: "pricing", reason: "price up", confidence: 0.8 })) });

afterEach(() => { vi.unstubAllGlobals(); });

describe("on-device lane", () => {
  it("reports what Chrome says, and 'unsupported' in other browsers", async () => {
    expect(await onDeviceStatus()).toBe("unsupported");
    fakeChrome({ status: "downloadable", replies: [] });
    expect(await onDeviceStatus()).toBe("downloadable");
    fakeChrome({ status: "something new", replies: [] });
    expect(await onDeviceStatus()).toBe("unavailable");
  });

  it("never starts the multi-GB download by itself", async () => {
    const c = fakeChrome({ status: "downloadable", replies: [answer(1)] });
    expect(await runOnDevice("triage", triageIn(1))).toEqual({ ok: false, error: "not_ready" });
    expect(c.LanguageModel.create).not.toHaveBeenCalled();
  });

  it("downloads only when asked, and reports progress as a fraction", async () => {
    fakeChrome({ status: "available", replies: [] });
    const seen: number[] = [];
    expect(await downloadOnDeviceModel((p) => seen.push(p))).toBe("available");
    expect(seen).toEqual([0.5]);
  });

  it("answers with the same prompt as the cloud lanes, under a JSON-schema constraint, and closes the session", async () => {
    const c = fakeChrome({ replies: [answer(1)] });
    const r = await runOnDevice<TriageOut>("triage", triageIn(1));
    expect(r.ok && r.data.results[0]).toMatchObject({ id: "C1", decision: "surface" });
    expect(c.systems[0]).toContain("decide which competitor changes deserve the founder's attention");
    expect(c.prompts[0].constraint).toMatchObject({ type: "object", properties: { results: { type: "array" } } });
    expect(c.destroyed()).toBe(1);
  });

  it("asks again without the constraint when this Chrome cannot decode with that schema", async () => {
    const c = fakeChrome({ replies: [answer(1)], rejectConstraint: true });
    const r = await runOnDevice("triage", triageIn(1));
    expect(r.ok).toBe(true);
    expect(c.prompts.map((p) => !!p.constraint)).toEqual([true, false]);
  });

  it("repairs one invalid answer, then gives up so the caller can use rules", async () => {
    let c = fakeChrome({ replies: ["Sure! Here you go", answer(1)] });
    const ok = await runOnDevice("triage", triageIn(1));
    expect(ok.ok && ok.attempts).toBe(2);
    expect(c.prompts[1].text).toContain("not valid");
    c = fakeChrome({ replies: ["nope", '{"results":[{"id":"X1"}]}'] });
    expect(await runOnDevice("triage", triageIn(1))).toEqual({ ok: false, error: "invalid_output" });
    expect(c.destroyed()).toBe(1);
  });

  it("splits a week of changes in halves when it does not fit the small context", async () => {
    // 4 changes × 1000 + room for the answer > 3600; 2 changes fit
    const c = fakeChrome({ replies: [answer(1, 2), answer(3, 4)], window: 3600 });
    const r = await runOnDevice<TriageOut>("triage", triageIn(4));
    expect(r.ok && r.data.results.map((x) => x.id)).toEqual(["C1", "C2", "C3", "C4"]);
    expect(c.prompts).toHaveLength(2);
    expect(c.destroyed()).toBe(3); // the oversized attempt is closed too
  });

  it("turns a Chrome error into a clean failure", async () => {
    fakeChrome({ replies: [Object.assign(new Error("boom"), { name: "UnknownError" })] });
    expect(await runOnDevice("triage", triageIn(1))).toEqual({ ok: false, error: "failed" });
  });

  it("has a JSON-schema constraint for every task", () => {
    for (const t of ["triage", "analyze", "icpRubric", "accountExtract", "opener", "oppExtract"] as const) expect(constraintFor(t)).toMatchObject({ type: "object" });
  });
});

describe("client order: cloud, then on-device, then rules", () => {
  const busy = () => vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false, error: "all_providers_failed" })));
  const memory = () => { const m = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) }); };

  it("uses the built-in model when every free cloud model is busy, and records it", async () => {
    busy(); fakeChrome({ replies: [answer(1)] });
    const r = await callLLM<TriageOut>("triage", "cheap", triageIn(1), { noCache: true, runId: "run_dev" });
    expect(r.usedRules).toBe(false);
    expect(r.meta).toMatchObject({ provider: "on-device", model: "gemini-nano" });
    await new Promise((res) => setTimeout(res, 20));
    expect((await getDB().llmCalls.toArray()).filter((c) => c.runId === "run_dev").map((c) => c.provider)).toEqual(["on-device"]);
  });

  it("falls back to rules when the founder turned it off, or Chrome has no model", async () => {
    busy(); memory(); fakeChrome({ replies: [answer(1)] });
    saveAISettings({ ...DEFAULT_AI, onDevice: "off" });
    expect((await callLLM("triage", "cheap", triageIn(1), { noCache: true })).usedRules).toBe(true);
    saveAISettings({ ...DEFAULT_AI });
    vi.unstubAllGlobals(); busy();
    expect((await callLLM("triage", "cheap", triageIn(1), { noCache: true })).usedRules).toBe(true);
  });

  it("asks the built-in model first when the founder prefers it, without calling the cloud", async () => {
    memory(); const f = vi.fn(); vi.stubGlobal("fetch", f); fakeChrome({ replies: [answer(1)] });
    saveAISettings({ ...DEFAULT_AI, onDevice: "prefer" });
    const r = await callLLM("triage", "cheap", triageIn(1), { noCache: true });
    expect(r.meta.provider).toBe("on-device");
    expect(f).not.toHaveBeenCalled();
    saveAISettings({ ...DEFAULT_AI });
  });
});
