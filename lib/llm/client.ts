"use client";
// Browser-side LLM client: Dexie cache → /api/llm → rules fallback. Records every call for the AI-usage panel.
import { activeWorkspace, getDB } from "@/lib/db";
import { sha256Hex } from "@/lib/hash";
import { newId } from "@/lib/ids";
import { loadAISettings } from "@/lib/settings";
import { rulesFor } from "./rules";
import { pacedWait } from "./retry";
import { ON_DEVICE, runOnDevice } from "./ondevice";
import type { Task, Tier } from "./schemas";

export interface LLMMeta { provider: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; cached: boolean; attempts: number }
export interface LLMResult<T> { data: T; meta: LLMMeta; usedRules: boolean; reason?: string }

export async function callLLM<T>(task: Task, tier: Tier, input: unknown, opts: { runId?: string; noCache?: boolean; onWait?: (seconds: number) => void } = {}): Promise<LLMResult<T>> {
  const db = getDB();
  const ai = loadAISettings();
  const rulesResult = (reason: string, error?: string): LLMResult<T> => {
    void db.llmCalls.add({ id: newId("llm"), task, provider: "rules", model: "rules", tokensIn: 0, tokensOut: 0, latencyMs: 0, cached: false, ok: !error, error, createdAt: new Date().toISOString(), runId: opts.runId });
    return { data: rulesFor(task, input) as T, meta: { provider: "rules", model: "rules", tokensIn: 0, tokensOut: 0, latencyMs: 0, cached: false, attempts: 0 }, usedRules: true, reason };
  };
  if (ai.rulesOnly) return rulesResult("rules-only mode");

  const key = await sha256Hex(`${task}|${tier}|${JSON.stringify(input)}`);
  if (!opts.noCache) {
    const hit = await db.llmCache.get(key);
    if (hit) {
      const v = hit.value as { data: T; meta: LLMMeta };
      void db.llmCalls.add({ id: newId("llm"), task, provider: v.meta.provider, model: v.meta.model, tokensIn: 0, tokensOut: 0, latencyMs: 0, cached: true, ok: true, createdAt: new Date().toISOString(), runId: opts.runId });
      return { data: v.data, meta: { ...v.meta, cached: true }, usedRules: false };
    }
  }
  // The model built into Chrome: first when the founder asked for it, otherwise only when every free cloud model is busy.
  let triedDevice = false;
  const viaDevice = async (why: string): Promise<LLMResult<T> | null> => {
    if (ai.onDevice === "off" || triedDevice) return null;
    triedDevice = true;
    const r = await runOnDevice<T>(task, input);
    if (!r.ok) return null;
    const meta: LLMMeta = { provider: ON_DEVICE.provider, model: ON_DEVICE.model, tokensIn: r.tokensIn, tokensOut: r.tokensOut, latencyMs: r.latencyMs, cached: false, attempts: r.attempts };
    const at = new Date().toISOString();
    void db.llmCache.put({ key, value: { data: r.data, meta }, createdAt: at });
    void db.llmCalls.add({ id: newId("llm"), task, provider: meta.provider, model: meta.model, tokensIn: meta.tokensIn, tokensOut: meta.tokensOut, latencyMs: meta.latencyMs, cached: false, ok: true, createdAt: at, runId: opts.runId });
    return { data: r.data, meta, usedRules: false, reason: why };
  };
  if (ai.onDevice === "prefer") { const d = await viaDevice("on-device first"); if (d) return d; }
  try {
    const ask = async () => (await (await fetch("/api/llm", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, tier, input, byok: ai.byok, noCache: opts.noCache, demo: activeWorkspace() === "demo" }),
    })).json()) as { ok: boolean; data?: T; meta?: LLMMeta; error?: string; retryAfterSec?: number };
    let json = await ask();
    // every free model only paced for a few seconds: wait for the slot instead of dropping to rules
    for (let attempt = 0, wait = pacedWait(json, 0); wait != null; wait = pacedWait(json, ++attempt)) {
      opts.onWait?.(wait);
      await new Promise((r) => setTimeout(r, wait! * 1000));
      json = await ask();
    }
    if (!json.ok || !json.data || !json.meta) return (await viaDevice("free cloud models busy")) ?? rulesResult(json.error ?? "ai_unavailable", json.error ?? "failed");
    void db.llmCache.put({ key, value: { data: json.data, meta: json.meta }, createdAt: new Date().toISOString() });
    void db.llmCalls.add({ id: newId("llm"), task, provider: json.meta.provider, model: json.meta.model, tokensIn: json.meta.tokensIn, tokensOut: json.meta.tokensOut, latencyMs: json.meta.latencyMs, cached: json.meta.cached, ok: true, createdAt: new Date().toISOString(), runId: opts.runId });
    return { data: json.data, meta: json.meta, usedRules: false };
  } catch (e) {
    return (await viaDevice("offline")) ?? rulesResult("network error", e instanceof Error ? e.message : "network");
  }
}
