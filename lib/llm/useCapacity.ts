"use client";
// One shared poller for GET /api/llm/status (the server's free-tier capacity). Every component that shows capacity uses this hook,
// so the header pill, the Rivals notice and the Settings panel cost one request a minute in total.
import { useEffect, useSyncExternalStore } from "react";
import type { GatewayStatus } from "@/lib/llm/gateway.server";

export type Capacity = Partial<Omit<GatewayStatus, "mode" | "lanes">> & { ok: boolean; mode: GatewayStatus["mode"]; lanes: GatewayStatus["lanes"] };

const FRESH_MS = 30_000;
let cached: { at: number; value: Capacity | null } | null = null;
let inflight: Promise<Capacity | null> | null = null;
const subs = new Set<() => void>();

export async function loadCapacity(force = false): Promise<Capacity | null> {
  if (!force && cached && Date.now() - cached.at < FRESH_MS) return cached.value;
  if (inflight) return inflight;
  inflight = (async () => {
    let value: Capacity | null = null;
    try {
      const r = await fetch("/api/llm/status", { cache: "no-store" });
      const j = (await r.json()) as Capacity;
      value = j && typeof j.mode === "string" && Array.isArray(j.lanes) ? j : null;
    } catch { value = null; }
    cached = { at: Date.now(), value };
    subs.forEach((s) => s());
    return value;
  })().finally(() => { inflight = null; });
  return inflight;
}

/** `null` until the first answer (or if the status endpoint cannot be reached: callers must then say nothing, not guess). */
function subscribe(onChange: () => void) {
  subs.add(onChange);
  return () => { subs.delete(onChange); };
}
const snapshot = () => cached?.value ?? null;
// The server never knows the capacity, so hydration always starts from null; the client's cached answer follows straight after.
// (Reading the cache in a useState initializer made the first client render differ from the server's whenever another
// component had already loaded it, which React reports as a hydration mismatch.)
const serverSnapshot = () => null;

export function useCapacity(pollMs = 60_000): { cap: Capacity | null; refresh: () => Promise<void> } {
  const cap = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  useEffect(() => {
    void loadCapacity();
    const t = setInterval(() => { if (document.visibilityState === "visible") void loadCapacity(true); }, pollMs);
    return () => clearInterval(t);
  }, [pollMs]);
  return { cap, refresh: async () => { await loadCapacity(true); } };
}

/** "00:00 UTC" expressed in the visitor's own clock, for "the free quota resets at …" messages. */
export function nextResetLocal(now = new Date()): string {
  const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return t.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
