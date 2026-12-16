// On-device lane: the model built into Chrome (Gemini Nano, through the Prompt API: Chrome 148+ on desktop and laptops).
// No key, no daily quota, no server: the page text never leaves the founder's computer. It runs the same prompts as the cloud
// lanes (lib/llm/prompt.ts) and its answers pass the same checks: the task's JSON schema (one repair attempt), then, downstream,
// quote verification against the page. It is much smaller than the cloud models, so Vigie uses it, by default, only when every
// free cloud model is busy, before falling back to plain rules. It never starts the model download by itself: Chrome requires a
// click for that, and the founder decides in Settings.
// API names follow developer.chrome.com/docs/ai/prompt-api (Dec 2026). Older Chrome builds named the context accounting
// inputUsage/inputQuota/measureInputUsage; both are accepted.
import { z } from "zod";
import { OUTPUT_SCHEMAS, type Task, type TriageOut } from "./schemas";
import { buildMessages, parseOutput } from "./prompt";
import { repairPrompt } from "./prompts/repair";
import { estimateTokens } from "./limits";

export type OnDeviceStatus = "unsupported" | "unavailable" | "downloadable" | "downloading" | "available";
export const ON_DEVICE = { provider: "on-device", model: "gemini-nano" } as const;

interface PromptOptions { responseConstraint?: object; signal?: AbortSignal }
interface LMSession {
  prompt(input: string, opts?: PromptOptions): Promise<string>;
  measureContextUsage?(input: string, opts?: PromptOptions): Promise<number>;
  measureInputUsage?(input: string, opts?: PromptOptions): Promise<number>;
  contextUsage?: number; contextWindow?: number; inputUsage?: number; inputQuota?: number;
  destroy(): void;
}
interface LMStatic {
  availability(opts?: object): Promise<string>;
  create(opts?: object): Promise<LMSession>;
}
/** The prompts and the answers are in English; pages in other languages still work, a little less well. */
const LANGS = { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] };
/** Room kept free in the context window for the answer. */
const ANSWER_ROOM = 1500;
const STATES: OnDeviceStatus[] = ["unavailable", "downloadable", "downloading", "available"];

function lm(): LMStatic | null {
  const g = globalThis as { LanguageModel?: LMStatic };
  return g.LanguageModel && typeof g.LanguageModel.availability === "function" && typeof g.LanguageModel.create === "function" ? g.LanguageModel : null;
}

export async function onDeviceStatus(): Promise<OnDeviceStatus> {
  const LM = lm();
  if (!LM) return "unsupported";
  try {
    const s = await LM.availability(LANGS);
    return STATES.includes(s as OnDeviceStatus) ? (s as OnDeviceStatus) : "unavailable";
  } catch { return "unavailable"; }
}

/** Start (or follow) Chrome's one-time model download. Call it from a click: Chrome needs a user gesture to begin. */
export async function downloadOnDeviceModel(onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<OnDeviceStatus> {
  const LM = lm();
  if (!LM) return "unsupported";
  const session = await LM.create({
    ...LANGS, signal,
    monitor(m: EventTarget) {
      m.addEventListener("downloadprogress", (e) => onProgress(Math.max(0, Math.min(1, Number((e as Event & { loaded?: number }).loaded) || 0))));
    },
  });
  session.destroy();
  return onDeviceStatus();
}

export type OnDeviceError = "unsupported" | "not_ready" | "too_big" | "invalid_output" | "failed";
export type OnDeviceResult<T> =
  | { ok: true; data: T; tokensIn: number; tokensOut: number; latencyMs: number; attempts: number }
  | { ok: false; error: OnDeviceError };

const errName = (e: unknown) => (e && typeof e === "object" && "name" in e ? String((e as { name: unknown }).name) : "");

/** JSON Schema for Chrome's constrained decoding. Null when the schema cannot be expressed; the prompt describes the JSON anyway. */
export function constraintFor(task: Task): object | null {
  try {
    const js = z.toJSONSchema(OUTPUT_SCHEMAS[task] as z.ZodType, { io: "input" }) as Record<string, unknown>; // what the model writes, before our trimming transforms
    delete js.$schema;
    return js;
  } catch { return null; }
}

type Attempt<T> = { ok: true; data: T; tokensIn: number; tokensOut: number; attempts: number } | { ok: false; error: OnDeviceError };

async function askOnce<T>(LM: LMStatic, task: Task, input: unknown, signal?: AbortSignal): Promise<Attempt<T>> {
  const [sys, user] = buildMessages(task, input);
  const schema = OUTPUT_SCHEMAS[task] as z.ZodType;
  let constraint = constraintFor(task);
  let session: LMSession | null = null;
  try {
    session = await LM.create({ ...LANGS, signal, initialPrompts: [{ role: "system", content: sys.content }] });
    const s = session;
    const window = s.contextWindow ?? s.inputQuota;
    const measure = s.measureContextUsage ?? s.measureInputUsage;
    if (window && measure) {
      const used = (s.contextUsage ?? s.inputUsage ?? 0) + (await measure.call(s, user.content));
      if (used + ANSWER_ROOM > window) return { ok: false, error: "too_big" };
    }
    const prompt = async (text: string) => {
      if (constraint) {
        try { return await s.prompt(text, { responseConstraint: constraint, signal }); }
        catch (e) {
          if (!["NotSupportedError", "TypeError", "SyntaxError"].includes(errName(e))) throw e;
          constraint = null; // this Chrome cannot decode with that schema: ask again without it (the prompt describes the JSON)
        }
      }
      return s.prompt(text, { signal });
    };
    let out = await prompt(user.content);
    let tokensOut = estimateTokens(out), attempts = 1;
    let parsed = parseOutput(schema, out);
    if (!parsed.ok) {
      attempts++;
      out = await prompt(repairPrompt(parsed.error)); // the session keeps the conversation, so the model sees its own reply
      tokensOut += estimateTokens(out);
      parsed = parseOutput(schema, out);
    }
    if (!parsed.ok) return { ok: false, error: "invalid_output" };
    return { ok: true, data: parsed.data as T, tokensIn: estimateTokens(sys.content + user.content), tokensOut, attempts };
  } catch (e) {
    return { ok: false, error: errName(e) === "QuotaExceededError" ? "too_big" : "failed" };
  } finally {
    session?.destroy();
  }
}

/** Run one task on the built-in model. Only when Chrome reports the model "available" (already downloaded). */
export async function runOnDevice<T>(task: Task, input: unknown, opts: { signal?: AbortSignal; now?: () => number } = {}): Promise<OnDeviceResult<T>> {
  const LM = lm();
  if (!LM) return { ok: false, error: "unsupported" };
  if ((await onDeviceStatus()) !== "available") return { ok: false, error: "not_ready" };
  const now = opts.now ?? (() => Date.now());
  const t0 = now();
  const r = await askOnce<T>(LM, task, input, opts.signal);
  if (r.ok) return { ...r, latencyMs: now() - t0 };
  // A week of changes can overflow the small on-device context: sort them in halves, like the cloud gateway does.
  const changes = (input as { changes?: unknown[] }).changes;
  if (r.error === "too_big" && task === "triage" && changes && changes.length > 1) {
    const mid = Math.ceil(changes.length / 2);
    const a = await runOnDevice<TriageOut>("triage", { ...(input as object), changes: changes.slice(0, mid) }, opts);
    if (!a.ok) return a;
    const b = await runOnDevice<TriageOut>("triage", { ...(input as object), changes: changes.slice(mid) }, opts);
    if (!b.ok) return b;
    return { ok: true, data: { results: [...a.data.results, ...b.data.results] } as T, tokensIn: a.tokensIn + b.tokensIn, tokensOut: a.tokensOut + b.tokensOut, attempts: a.attempts + b.attempts, latencyMs: now() - t0 };
  }
  return r;
}
