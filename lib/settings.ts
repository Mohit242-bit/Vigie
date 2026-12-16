"use client";
import { useSyncExternalStore } from "react";
import type { ProviderId } from "@/lib/llm/lanes";

/** When to use the model built into Chrome (lib/llm/ondevice.ts): never, when the free cloud models are busy, or first. */
export type OnDeviceMode = "off" | "fallback" | "prefer";
export interface AISettings {
  rulesOnly: boolean;
  onDevice: OnDeviceMode;
  providerOrder: ProviderId[];
  byok: { groq?: string; gemini?: string; openrouter?: string };
}
export const DEFAULT_AI: AISettings = { rulesOnly: false, onDevice: "fallback", providerOrder: ["groq", "gemini", "openrouter", "ollama"], byok: {} };
const KEY = "vigie.ai";
let cache: AISettings | null = null;
const listeners = new Set<() => void>();

export function loadAISettings(): AISettings {
  if (cache) return cache;
  if (typeof window === "undefined") return DEFAULT_AI;
  try { cache = { ...DEFAULT_AI, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { cache = DEFAULT_AI; }
  return cache!;
}
export function saveAISettings(s: AISettings) {
  cache = s;
  localStorage.setItem(KEY, JSON.stringify(s));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; cb(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); };
}
/** Hook: BYOK keys live in this browser only (localStorage), are sent per request and never logged. */
export function useAISettings(): AISettings {
  return useSyncExternalStore(subscribe, loadAISettings, () => DEFAULT_AI);
}
