"use client";
import { useEffect } from "react";
import { getDB } from "@/lib/db";
import { activeDelta, addActiveMs } from "@/lib/activeTime";

const INPUTS = ["pointerdown", "keydown", "scroll", "wheel", "touchstart", "mousemove"] as const;

/** Counts active time in Vigie (see lib/activeTime.ts). Mounted once, in the app shell. Local only. */
export function useActiveTimeTracker() {
  useEffect(() => {
    let lastInput = Date.now(), lastTick = Date.now(), pending = 0;
    const onInput = () => { lastInput = Date.now(); };
    const flush = () => { const ms = pending; pending = 0; if (ms > 0) addActiveMs(getDB(), ms).catch(() => {}); };
    const tick = () => {
      const now = Date.now();
      pending += activeDelta({ now, lastTick, lastInput, visible: document.visibilityState === "visible" });
      lastTick = now;
      if (pending >= 15_000) flush();
    };
    const onHide = () => { tick(); flush(); };
    for (const e of INPUTS) window.addEventListener(e, onInput, { passive: true, capture: true });
    const iv = window.setInterval(tick, 5000);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      window.clearInterval(iv);
      for (const e of INPUTS) window.removeEventListener(e, onInput, { capture: true });
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      onHide();
    };
  }, []);
}
