// Tiny animation kit for Vigie's illustrations. Every drawing is a pure function of time `t` in seconds, so a frame can be
// rendered for any t (the film's `?t=` stills, and frame-by-frame video export later) and nothing depends on wall-clock CSS.

export const C = {
  ink: "#1b2a41",
  inkSoft: "#3b4c68",
  paper: "#f6f1e6",
  paperDeep: "#ece2cd",
  white: "#ffffff",
  skyTop: "#f3d9b1",
  skyMid: "#f8e8cc",
  skyLow: "#fbf3e3",
  sun: "#f2b65a",
  sunGlow: "#f9d99a",
  cloud: "#fffaf0",
  sea: "#2f7584",
  seaDeep: "#22586a",
  seaLight: "#4f97a3",
  foam: "#e8f3f0",
  wood: "#a8714a",
  woodDark: "#7a4f33",
  woodLight: "#c99467",
  sail: "#fbf7ee",
  sailShade: "#e8dec8",
  brass: "#c8963e",
  brassLight: "#e8c47c",
  coral: "#df6a50",
  coralDark: "#b44b36",
  kelp: "#4f9d69",
  kelpDark: "#3a7a50",
  harbor: "#4a78b5",
  harborDark: "#365d90",
  gullGrey: "#b7c2cd",
  beak: "#f2a03d",
  skin: "#d9a074",
  skinShade: "#c18560",
  cap: "#1f3352",
  coat: "#24395c",
  cheek: "#e88b74",
  green: "#3d9a62",
  red: "#cf4a3a",
  grey: "#9aa5b4",
  greyLight: "#d9dee5",
} as const;

export const STROKE = 5;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
/** 0 before t0, 1 after t1, linear in between. */
export const prog = (t: number, t0: number, t1: number) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp((t - t0) / (t1 - t0)));

export const ease = {
  linear: (x: number) => x,
  in: (x: number) => x * x * x,
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  /** overshoots a little, then settles: a cartoon "pop" */
  back: (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  elastic: (x: number) => (x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

/** Tween a value from a to b between t0 and t1. */
export const tw = (t: number, t0: number, t1: number, a: number, b: number, e: (x: number) => number = ease.inOut) => lerp(a, b, e(prog(t, t0, t1)));
/** A cartoon pop-in scale (0 → 1 with overshoot) starting at t0. */
export const pop = (t: number, t0: number, d = 0.45) => (t < t0 ? 0 : ease.back(prog(t, t0, t0 + d)));
/** Opacity that fades in at tIn and (optionally) out at tOut. */
export const fade = (t: number, tIn: number, tOut = Infinity, d = 0.35) => Math.min(prog(t, tIn, tIn + d), 1 - prog(t, tOut - d, tOut));
/** A smooth oscillation, e.g. bobbing on the waves. */
export const osc = (t: number, period: number, amp: number, phase = 0) => amp * Math.sin((t / period) * Math.PI * 2 + phase);
/** True for a short moment every `every` seconds: blinking. */
export const blink = (t: number, every = 3.7, offset = 0) => ((t + offset) % every) < 0.13;

/** SVG transform helper. */
export const at = (x: number, y: number, s = 1, r = 0) => `translate(${x.toFixed(2)} ${y.toFixed(2)})${r ? ` rotate(${r.toFixed(2)})` : ""}${s !== 1 ? ` scale(${s.toFixed(4)})` : ""}`;

/** Deterministic pseudo-random numbers for scattering things (stars, foam) the same way every frame. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A wave line across [x0, x1] at height y, as an SVG path closed down to `bottom`. */
export function wavePath(t: number, { x0 = -40, x1 = 1960, y, amp, len, speed, phase = 0, bottom = 1200, step = 24 }: { x0?: number; x1?: number; y: number; amp: number; len: number; speed: number; phase?: number; bottom?: number; step?: number }) {
  let d = "";
  for (let x = x0; x <= x1 + step; x += step) {
    const k = (x / len) * Math.PI * 2 + t * speed + phase;
    const yy = y + Math.sin(k) * amp + Math.sin(k * 0.47 + 1.3) * amp * 0.35;
    d += `${d ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)} `;
  }
  return `${d}L${x1 + step} ${bottom} L${x0} ${bottom} Z`;
}

/** Height of the same wave at x (to float a boat on it). */
export function waveY(t: number, x: number, { y, amp, len, speed, phase = 0 }: { y: number; amp: number; len: number; speed: number; phase?: number }) {
  const k = (x / len) * Math.PI * 2 + t * speed + phase;
  return y + Math.sin(k) * amp + Math.sin(k * 0.47 + 1.3) * amp * 0.35;
}
