"use client";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { C } from "@/components/art/kit";
import { PITCH_TOTAL, PitchFrame } from "./pitch";

declare global {
  interface Window { __seek?: (t: number) => void }
}

/** Full-screen pitch frame for recording: `?t=` picks the moment, and `window.__seek(t)` redraws synchronously so a recorder can
 *  step through it frame by frame. */
export function PitchPlayer() {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    const q = Number(new URLSearchParams(window.location.search).get("t"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only readable after mount
    setT(Number.isFinite(q) && q > 0 ? Math.min(q, PITCH_TOTAL) : 0);
    window.__seek = (x: number) => flushSync(() => setT(Math.max(0, Math.min(PITCH_TOTAL, x))));
    return () => { delete window.__seek; };
  }, []);
  if (t === null) return <div style={{ width: "100vw", height: "100vh", background: C.ink }} />;
  return <div style={{ width: "100vw", height: "100vh", background: C.ink }} data-film-ready="1"><PitchFrame t={t} /></div>;
}
