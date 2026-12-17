"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SIGNALS } from "@/components/three/ocean/signals";

// three.js loads after the page, in its own chunk; until then (and on devices without WebGL) the still poster stands in.
const OceanCanvas = dynamic(() => import("@/components/three/ocean/OceanCanvas"), { ssr: false });

const POSTER = { src: "/hero/poster.jpg", w: 1920, h: 1080 };

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-4 w-4 ${className}`} aria-hidden>
      <path d="M3 8h9.2M8.6 4.2 12.4 8l-3.8 3.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const copy = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; sx?: number; sy?: number; at?: number }>({ x: 0, y: 0 });
  const [steered, setSteered] = useState(false);
  const [mode, setMode] = useState<"pending" | "gl" | "poster">("pending");
  const [still, setStill] = useState(false);
  const [stillT, setStillT] = useState<number | undefined>(undefined);
  const [clean, setClean] = useState(false);
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const capture = params.has("poster");
    const at = params.get("t");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Client-only facts (WebGL, motion preference, the capture flags), read once after mount.
    /* eslint-disable react-hooks/set-state-in-effect */
    setClean(capture);
    setStill(capture || reduced || at !== null);
    if (at !== null && Number.isFinite(Number(at))) setStillT(Number(at));
    setMode(hasWebGL() && !params.has("nogl") ? "gl" : "poster");
    /* eslint-enable react-hooks/set-state-in-effect */
    const el = section.current;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "120px" });
    if (el) io.observe(el);
    let told = false;
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      // A mouse over the sea steers the lighthouse; touch keeps the automatic sweep.
      const r = el?.getBoundingClientRect();
      if (e.pointerType !== "mouse" || !r || e.clientY < r.top || e.clientY > r.bottom) return;
      pointer.current.sx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.sy = ((e.clientY - r.top) / r.height) * 2 - 1;
      pointer.current.at = performance.now();
      if (!told) { told = true; setSteered(true); }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("pointermove", move); };
  }, []);

  // Without WebGL the poster is the scene: place the labels where its camera saw the signals, through the same object-fit crop.
  useEffect(() => {
    if (mode !== "poster") return;
    let gone = false;
    const place = async () => {
      const { PerspectiveCamera } = await import("three");
      const { poseCamera, projectSignals, coversCopy, STILL_T } = await import("@/components/three/ocean/scene");
      const el = section.current;
      if (gone || !el) return;
      const W = el.clientWidth, H = el.clientHeight;
      const cam = poseCamera(new PerspectiveCamera(), { t: STILL_T, aspect: POSTER.w / POSTER.h, motion: false });
      const spots = projectSignals(cam, POSTER.w, POSTER.h);
      const k = Math.max(W / POSTER.w, H / POSTER.h);
      const ox = (W - POSTER.w * k) / 2, oy = (H - POSTER.h * k) / 2;
      spots.forEach((at, i) => {
        const l = labels.current[i];
        if (!l) return;
        const x = at ? at.x * k + ox : -1, y = at ? at.y * k + oy : -1;
        const inView = at && x > 40 && x < W - 40 && !coversCopy(l, x, y, copy.current);
        l.style.visibility = inView ? "visible" : "hidden";
        l.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
      setReady(true);
    };
    place();
    window.addEventListener("resize", place);
    return () => { gone = true; window.removeEventListener("resize", place); };
  }, [mode]);

  return (
    <section ref={section} aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-night" style={{ height: "clamp(640px, 100svh, 1080px)" }}>
      {/* the still frame: first paint, and the whole scene where WebGL is missing */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center max-md:hidden" style={{ backgroundImage: `url(${POSTER.src})` }} />
      <div aria-hidden className="absolute inset-0 hidden bg-cover bg-center max-md:block" style={{ backgroundImage: "url(/hero/poster-portrait.jpg)" }} />
      {mode === "gl" && (
        <OceanCanvas
          className={`!absolute inset-0 transition-opacity duration-[1600ms] ease-out ${ready ? "opacity-100" : "opacity-0"}`}
          still={still}
          stillT={stillT}
          active={active}
          labels={labels}
          avoid={copy}
          pointer={pointer}
          onReady={() => setReady(true)}
        />
      )}

      {/* veils that keep the copy legible whatever the water does */}
      {!clean && (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-night/75 to-transparent" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_46%_40%_at_50%_40%,rgba(5,7,10,0.6),transparent_72%)]" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-night via-night/60 to-transparent" />
        </>
      )}

      {/* the signals' labels, pinned to their lights on the water */}
      {!clean && (
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
          {SIGNALS.map((s, i) => (
            <div
              key={s.id}
              ref={(el) => { labels.current[i] = el; }}
              data-lit="0"
              className="signal absolute left-0 top-0 will-change-transform"
              style={{ visibility: "hidden", ["--c" as string]: s.color }}
            >
              <div className={`relative -translate-x-1/2 -translate-y-full pb-11 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} style={{ transitionDelay: `${900 + i * 260}ms` }}>
                <div className="signal-chip rounded-[10px] border border-white/10 bg-[rgba(8,11,15,0.58)] px-3 py-2 backdrop-blur-md">
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em]" style={{ color: s.color }}>
                    <span className="signal-dot h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
                    {s.kind}
                  </p>
                  <p className="mt-1 whitespace-nowrap text-[13px] leading-snug text-bone">{s.text}</p>
                  <p className="mt-0.5 whitespace-nowrap font-mono text-[10.5px] text-bone-3">{s.meta}</p>
                </div>
                <span className="absolute bottom-0 left-1/2 h-11 w-px -translate-x-1/2 bg-gradient-to-b from-white/35 to-white/0" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* the copy */}
      <div className={`relative z-10 mx-auto flex h-full max-w-[1240px] flex-col items-center px-6 text-center sm:px-10 ${clean ? "invisible" : ""}`}>
        <div ref={copy} className="over-scene mt-[clamp(6.5rem,17vh,11rem)] flex max-w-[52rem] flex-col items-center">
          <p className="hero-in font-mono text-[11px] uppercase tracking-[0.28em] text-bone-2" style={{ animationDelay: "80ms" }}>
            <span className="max-sm:hidden">Vigie<span className="mx-2.5 text-bone-3">/</span></span>a weekly market scan for founders
          </p>
          <h1 id="hero-title" className="hero-in font-display mt-6 text-[clamp(3.3rem,7.4vw,7.1rem)] leading-[0.93] tracking-[-0.022em] text-bone" style={{ animationDelay: "180ms" }}>
            The lookout spots.<br /><em className="italic text-bone/85">You steer.</em>
          </h1>
          <p className="hero-in mt-7 max-w-[37rem] text-[1.06rem] leading-[1.68] text-bone-2" style={{ animationDelay: "320ms" }}>
            Every week Vigie reads your rivals&apos; pages, the events worth your hours and the companies that fit your customer.
            It brings back only what needs a decision, quotes the page word for word, and leaves every call to you.
          </p>
          {/* The front door: a plain GET form, so it works before the page's scripts have loaded. */}
          <form action="/start" method="get" className="hero-in mt-9 w-full max-w-[35rem]" style={{ animationDelay: "440ms" }} data-testid="hero-start">
            <div className="flex flex-col gap-2 rounded-[22px] border border-white/15 bg-[rgba(8,11,15,0.58)] p-2 shadow-[0_24px_70px_-30px_rgba(242,165,65,0.45)] backdrop-blur-md transition-colors duration-300 focus-within:border-lamp/60 sm:flex-row sm:items-center sm:rounded-full sm:p-1.5">
              <label htmlFor="hero-site" className="sr-only">Your startup&apos;s website</label>
              <input id="hero-site" name="site" inputMode="url" autoComplete="url" spellCheck={false} placeholder="Your startup's website"
                className="h-11 min-w-0 flex-1 bg-transparent px-4 text-[15.5px] text-bone placeholder:text-bone-3 focus:outline-none" />
              <button type="submit" className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-lamp pl-5 pr-4 text-[15px] font-medium text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-[background-color,transform] duration-300 hover:bg-lamp-2">
                Scan my market <Arrow className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </button>
            </div>
            <p className="mt-3.5 text-[13px] leading-relaxed text-bone-3">
              Free, no sign-up: what your rivals shipped and charge, read live. Or{" "}
              <Link href="/demo" className="text-bone-2 underline decoration-white/25 underline-offset-4 hover:text-bone">play the eight-week demo</Link>{" "}
              and <a href="#try" className="text-bone-2 underline decoration-white/25 underline-offset-4 hover:text-bone">try the human checkpoint</a>.
            </p>
          </form>
        </div>
        {mode === "gl" && !still && (
          <p aria-hidden className={`pointer-events-none absolute bottom-8 right-10 hidden font-mono text-[10.5px] uppercase tracking-[0.24em] transition-opacity duration-1000 [@media(hover:hover)_and_(pointer:fine)]:lg:block ${ready ? (steered ? "text-bone-3 opacity-60" : "text-bone-2 opacity-100") : "opacity-0"}`}>
            <span className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-lamp align-middle" />Move your cursor: you steer the beam
          </p>
        )}
        <a href="#numbers" className="hero-in group mb-7 mt-auto hidden flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.24em] text-bone-3 transition-colors hover:text-bone sm:flex" style={{ animationDelay: "900ms" }}>
          How a week is read
          <span className="relative block h-9 w-px overflow-hidden bg-white/10"><span className="absolute inset-x-0 top-0 h-3 animate-[scan_2.4s_ease-in-out_infinite] bg-bone/70" /></span>
        </a>
      </div>
    </section>
  );
}
