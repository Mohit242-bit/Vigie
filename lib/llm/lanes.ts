// "Lanes": one (provider, model) pair with its own free-tier budget. The gateway spreads load over lanes instead of
// walking a single provider order, because free limits are per model (Groq, Gemini) or per account (OpenRouter, GitHub).
//
// Sources (checked 2026-12-16):
//  - Groq free plan, console.groq.com/docs/rate-limits: gpt-oss-120b, gpt-oss-20b and qwen3 each 10 RPM, 100 RPD, 8K TPM, 200K TPD
//    (per model, per organization). The old llama-3.1-8b / 3.3-70b models are no longer on the free plan.
//  - Gemini API (ai.google.dev pricing): free of charge for gemini-4-hydrogen, 3.8-flash, 3.6-flash, 3.5/3.1/2.5-flash-lite,
//    3-flash-preview and Gemma 4. Pro and the other 4.x models have no free tier. Per-model quotas are only shown in AI Studio, so the
//    numbers below are conservative pacing guesses; the real limits are learned from 429 responses.
//  - OpenRouter: 20 RPM and 50 RPD for :free models per ACCOUNT (extra keys do not help; buying credit lifts it, but that is "paid").
//  - GitHub Models (free for every GitHub account): about 15 RPM / 150 RPD on low-tier models with 8K input and 4K output tokens per call.
//  - Excluded on purpose: Mistral (no API on the free plan), Cerebras and anything else that needs a card or paid credit. The challenge
//    allows only models that are free to access for any participant.
import type { Tier } from "./schemas";

export type ProviderId = "groq" | "gemini" | "openrouter" | "github" | "ollama";
export const DEFAULT_ORDER: ProviderId[] = ["groq", "gemini", "openrouter", "github", "ollama"];
export const PROVIDERS: ProviderId[] = DEFAULT_ORDER;

export interface LaneCaps {
  /** accepts reasoning_effort (and spends extra output tokens thinking) */
  reasoningEffort?: boolean;
  /** no system role: fold the system prompt into the user message */
  noSystem?: boolean;
  /** no response_format json_object */
  noJson?: boolean;
}

export interface LaneSpec {
  id: string;
  provider: ProviderId;
  /** exact model id to call; also the fallback when model discovery is unavailable */
  model: string;
  /** resolve the real id from the provider's model list instead (for ids that change often) */
  match?: RegExp;
  /** higher = preferred for that tier; remaining daily headroom scales it at runtime */
  rank: Record<Tier, number>;
  rpm: number;
  /** soft daily request budget (a little under the real limit) */
  rpd: number;
  /** tokens per minute the provider allows for this lane; Infinity when not an issue */
  tpm: number;
  /** ceiling for estimated input + output tokens of one request */
  maxRequestTokens: number;
  /** lanes in a group share one daily budget (OpenRouter and GitHub limit per account, not per model) */
  group?: string;
  /** sampling temperature; null = leave the provider default (Gemini 3+ and Gemma degrade below 1.0) */
  temp: number | null;
  caps?: LaneCaps;
}

type Base = Pick<LaneSpec, "rpm" | "rpd" | "tpm" | "maxRequestTokens" | "temp" | "group">;
const GROQ: Base = { rpm: 10, rpd: 95, tpm: 7200, maxRequestTokens: 6800, temp: 0.2, group: undefined };
const FLASH: Base = { rpm: 4, rpd: 18, tpm: Infinity, maxRequestTokens: 30000, temp: null, group: undefined }; // reported 5 RPM / 20 RPD
const LITE: Base = { rpm: 12, rpd: 400, tpm: Infinity, maxRequestTokens: 30000, temp: null, group: undefined }; // reported 15 RPM / 500 RPD
const OR: Base = { rpm: 15, rpd: 45, tpm: Infinity, maxRequestTokens: 28000, temp: 0.2, group: "openrouter-free" };
const GH: Base = { rpm: 10, rpd: 40, tpm: Infinity, maxRequestTokens: 7500, temp: 0.2, group: "github-models" };
const LOCAL: Base = { rpm: Infinity, rpd: Infinity, tpm: Infinity, maxRequestTokens: 30000, temp: 0.2, group: undefined };

export const LANE_SPECS: LaneSpec[] = [
  // Open-weight Gemma on the Gemini API free tier: the high-volume workhorse for cheap tasks (reported ~30 RPM and ~14K requests a day)
  { id: "gemini/gemma-4", provider: "gemini", model: "gemma-4-31b-it", match: /^gemma-4/i, rank: { cheap: 9, deep: 6.8 }, ...LITE, rpm: 25, rpd: 12000, maxRequestTokens: 12000, caps: { noSystem: true, noJson: true } },
  { id: "gemini/3.5-flash-lite", provider: "gemini", model: "gemini-3.5-flash-lite", rank: { cheap: 8, deep: 6.5 }, ...LITE },
  { id: "gemini/3.1-flash-lite", provider: "gemini", model: "gemini-3.1-flash-lite", rank: { cheap: 7, deep: 6 }, ...LITE },
  { id: "gemini/2.5-flash-lite", provider: "gemini", model: "gemini-2.5-flash-lite", rank: { cheap: 6.5, deep: 5.5 }, ...LITE },
  { id: "gemini/4-hydrogen", provider: "gemini", model: "gemini-4-hydrogen", rank: { deep: 10, cheap: 3 }, ...FLASH, caps: { reasoningEffort: true } },
  { id: "gemini/3.8-flash", provider: "gemini", model: "gemini-3.8-flash", rank: { deep: 9.5, cheap: 3 }, ...FLASH, caps: { reasoningEffort: true } },
  { id: "gemini/3.6-flash", provider: "gemini", model: "gemini-3.6-flash", rank: { deep: 8.5, cheap: 3 }, ...FLASH, caps: { reasoningEffort: true } },
  { id: "gemini/3-flash-preview", provider: "gemini", model: "gemini-3-flash-preview", rank: { deep: 7.5, cheap: 3 }, ...FLASH, caps: { reasoningEffort: true } },
  // Groq: three chat models, 100 requests a day each, 8K tokens a minute
  { id: "groq/gpt-oss-120b", provider: "groq", model: "openai/gpt-oss-120b", rank: { deep: 9, cheap: 4 }, ...GROQ, caps: { reasoningEffort: true } },
  { id: "groq/qwen3", provider: "groq", model: "qwen/qwen3.8-27b", match: /^qwen\/qwen3/i, rank: { deep: 7, cheap: 4.5 }, ...GROQ },
  { id: "groq/gpt-oss-20b", provider: "groq", model: "openai/gpt-oss-20b", rank: { cheap: 6, deep: 5 }, ...GROQ, caps: { reasoningEffort: true } },
  // OpenRouter :free pool: last resort, ~45 requests a day shared by all of these
  { id: "openrouter/gpt-oss-120b", provider: "openrouter", model: "openai/gpt-oss-120b:free", match: /gpt-oss-120b.*:free$/i, rank: { deep: 6, cheap: 4 }, ...OR },
  { id: "openrouter/llama-70b", provider: "openrouter", model: "meta-llama/llama-3.3-70b-instruct:free", match: /llama-3\.\d-70b.*:free$/i, rank: { deep: 5.5, cheap: 4 }, ...OR },
  { id: "openrouter/gemma", provider: "openrouter", model: "google/gemma-3-27b-it:free", match: /gemma-[\d.]+-(27|31)b.*:free$/i, rank: { cheap: 5, deep: 4 }, ...OR, caps: { noSystem: true, noJson: true } },
  // GitHub Models (experimental; verify with `npm run ai:probe`): one more independent free pool
  { id: "github/mini", provider: "github", model: "openai/gpt-4.1-mini", match: /^openai\/gpt-[\d.]+-mini$/i, rank: { cheap: 5.8, deep: 5.2 }, ...GH },
  // Local Ollama: unlimited and private; preferred whenever it is configured
  { id: "ollama/deep", provider: "ollama", model: "gpt-oss:20b", match: /^(gpt-oss:20b|qwen3[^:]*:(14|30|32)b|qwen2\.5:(14|32)b|llama3\.3.*)/i, rank: { deep: 11, cheap: 8 }, ...LOCAL },
  { id: "ollama/cheap", provider: "ollama", model: "qwen2.5:7b", match: /^(qwen3[^:]*:(4|8)b|qwen2\.5:(3|7)b|llama3\.[12]:(3|8)b|gemma[\d.]*:(4|9|12)b)/i, rank: { cheap: 11, deep: 7 }, ...LOCAL },
];

/** Operators can pin an exact model per provider and tier without touching code: GROQ_MODEL_DEEP, GEMINI_MODEL_CHEAP, ... */
export function pinnedSpecs(env: Record<string, string | undefined>): LaneSpec[] {
  const out: LaneSpec[] = [];
  const base: Record<ProviderId, Base> = { groq: GROQ, gemini: LITE, openrouter: OR, github: GH, ollama: LOCAL };
  for (const provider of PROVIDERS) {
    for (const tier of ["cheap", "deep"] as Tier[]) {
      const model = env[`${provider.toUpperCase()}_MODEL_${tier.toUpperCase()}`]?.trim();
      if (!model || !/^[\w./:@-]{2,100}$/.test(model)) continue;
      out.push({ id: `pin/${provider}/${tier}`, provider, model, rank: { cheap: tier === "cheap" ? 20 : 8, deep: tier === "deep" ? 20 : 8 }, ...base[provider], caps: undefined });
    }
  }
  return out;
}

export const ENV_KEYS: Record<Exclude<ProviderId, "ollama">, string> = {
  groq: "GROQ_API_KEY", gemini: "GEMINI_API_KEY", openrouter: "OPENROUTER_API_KEY", github: "GITHUB_MODELS_TOKEN",
};
export const BASES: Record<ProviderId, (env: Record<string, string | undefined>) => string | undefined> = {
  groq: () => "https://api.groq.com/openai/v1",
  gemini: () => "https://generativelanguage.googleapis.com/v1beta/openai",
  openrouter: () => "https://openrouter.ai/api/v1",
  github: () => "https://models.github.ai/inference",
  ollama: (env) => env.OLLAMA_BASE_URL?.replace(/\/$/, ""),
};
/** Where each provider lists its models (GitHub has its own catalog endpoint). */
export function modelsUrl(provider: ProviderId, base: string): string {
  if (provider === "ollama") return base.replace(/\/v1$/, "") + "/api/tags";
  if (provider === "github") return "https://models.github.ai/catalog/models";
  return base + "/models";
}
