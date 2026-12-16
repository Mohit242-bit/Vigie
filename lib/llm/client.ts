"use client";
// Browser-side LLM client: Dexie cache → /api/llm → rules fallback. Records every call for the AI-usage panel.
import { activeWorkspace, getDB } from "@/lib/db";
import { sha256Hex } from "@/lib/hash";
import { newId } from "@/lib/ids";
import { loadAISettings } from "@/lib/settings";
import { rulesFor } from "./rules";
import type { Task, Tier } from "./schemas";

export interface LLMMeta { provider: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; cached: boolean; attempts: number }
export interface LLMResult<T> { data: T; meta: LLMMeta; usedRules: boolean; reason?: string }

export async function callLLM<T>(task: Task, tier: Tier, input: unknown, opts: { runId?: string; noCache?: boolean } = {}): Promise<LLMResult<T>> {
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
  try {
    const res = await fetch("/api/llm", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, tier, input, byok: ai.byok, noCache: opts.noCache, demo: activeWorkspace() === "demo" }),
    });
    const json = (await res.json()) as { ok: boolean; data?: T; meta?: LLMMeta; error?: string };
    if (!json.ok || !json.data || !json.meta) return rulesResult(json.error ?? "ai_unavailable", json.error ?? "failed");
    void db.llmCache.put({ key, value: { data: json.data, meta: json.meta }, createdAt: new Date().toISOString() });
    void db.llmCalls.add({ id: newId("llm"), task, provider: json.meta.provider, model: json.meta.model, tokensIn: json.meta.tokensIn, tokensOut: json.meta.tokensOut, latencyMs: json.meta.latencyMs, cached: json.meta.cached, ok: true, createdAt: new Date().toISOString(), runId: opts.runId });
    return { data: json.data, meta: json.meta, usedRules: false };
  } catch (e) {
    return rulesResult("network error", e instanceof Error ? e.message : "network");
  }
}
