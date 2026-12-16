// Energy and carbon estimate of Vigie's AI calls, following the EcoLogits methodology (GenAI Impact; Rincé & Banse, JOSS 2025,
// doi:10.21105/joss.07471; method text CC BY-SA 4.0: https://ecologits.ai/latest/methodology/llm_inference/). Re-implemented here
// in a few lines instead of bundling the 1.4 MB library, for open-weight models whose size is public.
//
// What it models: one request on cloud H100-class GPU servers (the EcoLogits reference). Energy per output token is a fitted
// function of active parameters at batch size 64; the server's non-GPU power and the data-centre PUE are added; carbon uses an
// electricity mix; embodied (manufacturing) impact is allocated by time. What it does not know: Groq runs its own LPU chips, not
// H100s, and real batch sizes and grids vary. So this is an order-of-magnitude estimate, labelled as such wherever it is shown.
import type { LLMCall } from "@/lib/types";

export const ECOLOGITS = {
  alpha: 1.17e-6, beta: -1.12e-2, gamma: 4.05e-5, // Wh per output token = alpha·e^(beta·B)·P_active + gamma (P in billions)
  batch: 64,
  serverW: 1200, gpusInstalled: 8, gpuMemGB: 80, quantBits: 16, memOverhead: 1.2,
  pue: 1.2, // used when the provider's data-centre PUE is unknown
  lifetimeS: 3 * 365 * 24 * 3600,
  serverEmbodiedKg: 5700, gpuEmbodiedKg: 273, // p5.48xlarge without GPUs; one H100 80GB
} as const;
/** World-average electricity carbon intensity, kg CO2e per kWh (Our World in Data, recent years, rounded). */
export const GRID_KG_PER_KWH = 0.47;
/** Generation-speed assumption when the real one is unknown (recorded answers): time-to-first-token + tokens / speed. */
export const TTFT_S = 0.5, TOKENS_PER_S = 100;

export interface ModelSize { totalB: number; activeB: number; assumed?: boolean }
const SIZES: [RegExp, ModelSize][] = [
  [/gpt-oss-120b/i, { totalB: 117, activeB: 5.1 }], // mixture of experts: 117B total, 5.1B active (OpenAI model card)
  [/gpt-oss-20b/i, { totalB: 21, activeB: 3.6 }],
  [/qwen3[.\d]*-27b/i, { totalB: 27, activeB: 27, assumed: true }], // treated as dense
  [/gemma-4-31b/i, { totalB: 31, activeB: 31 }],
  [/gemma-3-27b/i, { totalB: 27, activeB: 27 }],
  [/llama-3\.\d-70b/i, { totalB: 70, activeB: 70 }],
];
export function modelSize(model: string): ModelSize | null {
  return SIZES.find(([re]) => re.test(model))?.[1] ?? null;
}

export interface Footprint { wh: number; gCo2: number }

/** One request. Returns null for models whose size is not public (closed models), so nothing is made up for them. */
export function requestFootprint(model: string, tokensOut: number): Footprint | null {
  const size = modelSize(model);
  if (!size || tokensOut <= 0) return null;
  const e = ECOLOGITS;
  const whPerToken = e.alpha * Math.exp(e.beta * e.batch) * size.activeB + e.gamma;
  const memGB = e.memOverhead * size.totalB * (e.quantBits / 8);
  const gpus = 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(memGB / e.gpuMemGB))));
  const seconds = TTFT_S + tokensOut / TOKENS_PER_S;
  const serverWh = (seconds / 3600) * e.serverW * (gpus / e.gpusInstalled) / e.batch;
  const gpuWh = gpus * tokensOut * whPerToken;
  const wh = e.pue * (serverWh + gpuWh);
  const usageG = (wh / 1000) * GRID_KG_PER_KWH * 1000;
  const embodiedG = (seconds / (e.batch * e.lifetimeS)) * ((gpus / e.gpusInstalled) * e.serverEmbodiedKg + gpus * e.gpuEmbodiedKg) * 1000;
  return { wh, gCo2: usageG + embodiedG };
}

export interface CallsFootprint extends Footprint { estimated: number; unknown: number; onDevice: number }
/** All successful model calls (cached answers count once, for the call that recorded them). On-device answers ran on the founder's
 *  own computer: no data centre involved, so they are counted apart, not estimated. */
export function callsFootprint(calls: Pick<LLMCall, "ok" | "provider" | "model" | "tokensOut">[]): CallsFootprint {
  let wh = 0, g = 0, estimated = 0, unknown = 0, onDevice = 0;
  for (const c of calls) {
    if (!c.ok || c.provider === "rules") continue;
    if (c.provider === "on-device") { onDevice++; continue; }
    const f = requestFootprint(c.model, c.tokensOut);
    if (!f) { unknown++; continue; }
    wh += f.wh; g += f.gCo2; estimated++;
  }
  return { wh, gCo2: g, estimated, unknown, onDevice };
}

/** "1.2 Wh", "0.35 Wh", "18 mWh" */
export const fmtWh = (wh: number) => (wh >= 10 ? `${Math.round(wh)} Wh` : wh >= 0.1 ? `${wh.toFixed(wh >= 1 ? 1 : 2)} Wh` : `${Math.max(1, Math.round(wh * 1000))} mWh`);
/** Minutes a 10 W LED bulb would run on that energy: a picture people can hold. */
export const ledMinutes = (wh: number) => (wh / 10) * 60;
