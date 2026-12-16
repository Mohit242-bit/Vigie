"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { SAMPLE_ANALYSIS as A, SAMPLE_CARD_ID } from "@/lib/landing/sampleCard";
import { shuffledOrder } from "@/lib/rivals/order";

// How one week is read, told in seven steps on a small 3D stage built from real HTML: the demo's pricing page (last week's copy
// behind this week's), the lines that changed, the triage, the card the model wrote, the quote check, and the hand-off to you.
// Every element has one pose per step; CSS transitions move it between them as the steps scroll past.

const W = 760;
const H = 540;
const STEP_COUNT = 7;

type Kind = "same" | "noise" | "price" | "added";
interface Line { id: string; last: string; now: string; kind: Kind; y: number; title?: boolean }
// The demo's pricing page for Brightloom Code (lib/demoRivals.ts). The counter changed a week before the prices: drawn together here.
const LINES: Line[] = [
  { id: "title", last: "Pricing", now: "Pricing", kind: "same", y: 26, title: true },
  { id: "sub", last: "Simple plans for every team", now: "Simple plans for every team", kind: "same", y: 70 },
  { id: "count", last: "Trusted by 12,400 teams worldwide", now: "Trusted by 12,950 teams worldwide", kind: "noise", y: 100 },
  { id: "hobby", last: "Hobby · Free", now: "Hobby · Free", kind: "same", y: 152 },
  { id: "pro", last: "Pro · $20 /month", now: "Pro · $25 /month", kind: "price", y: 190 },
  { id: "teams", last: "Teams · $40 /month per user", now: "Teams · $48 /month per user", kind: "price", y: 228 },
  { id: "ent", last: "Enterprise · Contact sales", now: "Enterprise · Contact sales", kind: "same", y: 266 },
  { id: "annual", last: "", now: "Annual billing saves 15%", kind: "added", y: 316 },
];
const CHANGED = LINES.filter((l) => l.kind !== "same");

const PAGE = { x: 34, y: 54, w: 318, h: 420 };
const CARD = { x: 396, y: 30, w: 336, h: 480 };

const STEPS: { title: string; body: string; code: string }[] = [
  { title: "It reads the pages you chose.", body: "Your rivals' pricing, changelog, blog and careers pages, fetched the way a browser would, with robots.txt respected. This week's copy lands on top of last week's.", code: "lib/engine/fetch.server.ts" },
  { title: "Same as last week? Skipped.", body: "Plain code compares the two copies line by line. No AI and no cost: most weeks, most pages stop right here.", code: "lib/engine/diff.ts" },
  { title: "Only the changed lines move on.", body: "The model never reads the whole page. Four lines changed, so four lines go forward, each with its old version beside it.", code: "lib/engine/unifiedDiff.ts" },
  { title: "Rules and a small free model set the noise aside.", body: "A counter that only changed its digits is dropped. Nothing is thrown away: it waits in the Decision log, where one click puts it back.", code: "lib/engine/prescore.ts · gpt-oss-20b" },
  { title: "A bigger free model explains what is left.", body: "Competing explanations, never a verdict. Each carries tripwires: the evidence that would prove it in a later scan.", code: "gpt-oss-120b" },
  { title: "Every quote is checked, word for word.", body: "A quote the page does not contain is flagged before you see the card. Lines that read like orders to an AI never reach the model.", code: "lib/engine/verify.ts" },
  { title: "Then it stops. The call is yours.", body: "The explanations come shuffled with none pre-selected, and acting stays locked until you choose. Very sure? It argues the other side first.", code: "lib/rivals/order.ts · lib/rivals/challenge.ts" },
];

/** One pose per step (missing steps repeat the previous pose). */
type Pose = { t?: string; o?: number; f?: string };
function pose(step: number, poses: Record<number, Pose>): CSSProperties {
  let p: Pose = {};
  for (let i = 0; i <= step; i++) if (poses[i]) p = { ...p, ...poses[i] };
  return { transform: p.t ?? "none", opacity: p.o ?? 1, filter: p.f };
}

const ease = "transform 1000ms var(--ease-in-out-soft), opacity 750ms var(--ease-out-soft), filter 750ms var(--ease-out-soft)";

function Abs({ x, y, w, h, style, className = "", children }: { x: number; y: number; w: number; h?: number; style?: CSSProperties; className?: string; children?: ReactNode }) {
  return <div className={`absolute ${className}`} style={{ left: x, top: y, width: w, height: h, transition: ease, transformStyle: "preserve-3d", willChange: "transform, opacity", ...style }}>{children}</div>;
}

function Browser({ url, tag, children, dim }: { url: string; tag: string; children?: ReactNode; dim?: boolean }) {
  return (
    <div className={`h-full overflow-hidden rounded-[14px] border ${dim ? "border-white/[0.07] bg-[#0b0f13]" : "border-white/[0.12] bg-[#0f1419]"} shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]`}>
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-2">
        <span className="flex gap-1"><i className="h-1.5 w-1.5 rounded-full bg-white/15" /><i className="h-1.5 w-1.5 rounded-full bg-white/15" /><i className="h-1.5 w-1.5 rounded-full bg-white/15" /></span>
        <span className="flex-1 truncate rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[9.5px] text-bone-3">{url}</span>
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-bone-3">{tag}</span>
      </div>
      {children}
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-moss/40 bg-moss/10 px-1.5 py-px font-mono text-[9px] uppercase tracking-[0.12em] text-moss transition-all duration-700 ${on ? "scale-100 opacity-100" : "scale-75 opacity-0"}`}>
      <svg viewBox="0 0 10 10" className="h-2 w-2" aria-hidden><path d="M2 5.2 4.1 7.2 8 2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      word for word
    </span>
  );
}

function Stage({ step }: { step: number }) {
  const order = shuffledOrder(A.hypotheses.length, SAMPLE_CARD_ID);
  const world = pose(step, {
    0: { t: "rotateX(14deg) rotateY(-20deg) rotateZ(1deg) translateZ(-40px)" },
    2: { t: "rotateX(12deg) rotateY(-24deg) rotateZ(1deg) translateZ(-30px) translateX(-10px)" },
    4: { t: "rotateX(10deg) rotateY(-18deg) rotateZ(0.5deg) translateZ(-20px)" },
    6: { t: "rotateX(0deg) rotateY(0deg) rotateZ(0deg) translateZ(0px)" },
  });

  return (
    <div className="relative" style={{ width: W, height: H, transformStyle: "preserve-3d", transition: "transform 1300ms var(--ease-in-out-soft)", transform: world.transform }}>
      {/* the floor grid: a faint chart table under everything */}
      <Abs x={-60} y={-40} w={W + 120} h={H + 80} style={pose(step, { 0: { t: "translateZ(-160px)", o: 0.55 }, 6: { o: 0 } })}>
        <div className="h-full w-full rounded-[28px] border border-white/[0.04] [background-image:linear-gradient(rgba(236,231,222,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(236,231,222,0.045)_1px,transparent_1px)] [background-size:38px_38px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]" />
      </Abs>

      {/* last week's copy */}
      <Abs x={PAGE.x} y={PAGE.y} w={PAGE.w} h={PAGE.h} style={pose(step, { 0: { t: "translate3d(122px,-52px,-150px)", o: 0.8 }, 1: { o: 0.5 }, 2: { t: "translate3d(-26px,-30px,-120px)", o: 0.2 }, 6: { o: 0, t: "translate3d(-26px,-30px,-200px)" } })}>
        <Browser url="brightloom-code.example/pricing" tag="last week" dim>
          <div className="relative">
            {LINES.filter((l) => l.last).map((l) => (
              <p key={l.id} className={`absolute left-5 right-4 truncate ${l.title ? "font-display text-[26px] text-bone/50" : "text-[11.5px] text-bone-3/70"}`} style={{ top: l.y }}>{l.last}</p>
            ))}
          </div>
        </Browser>
      </Abs>

      {/* this week's copy */}
      <Abs x={PAGE.x} y={PAGE.y} w={PAGE.w} h={PAGE.h} style={pose(step, { 0: { t: "translate3d(190px,0,0)" }, 2: { t: "translate3d(0,0,-50px)", o: 0.5 }, 5: { t: "translate3d(0,0,0)", o: 1 }, 6: { t: "translate3d(0,0,-120px)", o: 0 } })}>
        <Browser url="brightloom-code.example/pricing" tag="this week">
          <div className="relative">
            {LINES.map((l) => {
              const changed = l.kind !== "same";
              const quoted = l.kind === "price" || l.kind === "added";
              const dim = step >= 1 && !changed;
              return (
                <div key={l.id} className="absolute left-3 right-3 flex items-center gap-2 rounded-md px-2 transition-all duration-700" style={{ top: l.y - 4, height: l.title ? 40 : 26, opacity: dim ? 0.28 : 1, background: step >= 1 && changed && step < 5 ? "rgba(242,165,65,0.08)" : step >= 5 && quoted ? "rgba(63,174,122,0.09)" : "transparent", boxShadow: step >= 1 && changed && step < 5 ? "inset 2px 0 0 #f2a541" : step >= 5 && quoted ? "inset 2px 0 0 #3fae7a" : "none" }}>
                  <span className={`truncate ${l.title ? "font-display text-[26px] text-bone" : "text-[11.5px] text-bone-2"}`}>{l.now}</span>
                  {quoted && <span className="ml-auto shrink-0"><Check on={step >= 5} /></span>}
                </div>
              );
            })}
            {/* the reading pass */}
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-lamp/15 to-transparent ${step === 0 ? "animate-[scan_3.2s_ease-in-out_infinite]" : "opacity-0"}`} />
          </div>
        </Browser>
      </Abs>

      {/* the changed lines, lifted off the page */}
      {CHANGED.map((l, i) => {
        const fromY = PAGE.y + 38 + l.y - 4;
        const at = { x: 404, y: 46 + i * 70 };
        const isNoise = l.kind === "noise";
        const dx = at.x - (PAGE.x + 12), dy = at.y - fromY;
        return (
          <Abs key={l.id} x={PAGE.x + 12} y={fromY} w={300}
            style={pose(step, {
              0: { t: "translate3d(190px,0,0)", o: 0 },
              2: { t: `translate3d(${dx}px, ${dy}px, 70px)`, o: 1 },
              3: isNoise ? { t: `translate3d(${dx + 10}px, ${414 - fromY}px, 10px) rotateX(-8deg)`, o: 0.55, f: "saturate(0.2)" } : { t: `translate3d(${dx}px, ${dy - 18}px, 90px)`, o: 1 },
              4: isNoise ? { o: 0 } : { t: `translate3d(${dx + 16}px, ${dy + 40}px, 10px) scale(0.92)`, o: 0 },
              6: isNoise ? { o: 0 } : {},
            })}>
            <div className="rounded-xl border border-white/[0.12] bg-[#121920]/95 px-3 py-2 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur">
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-bone-3">{isNoise ? "changed · digits only" : l.kind === "added" ? "added" : "changed"}</p>
              {l.last && <p className="mt-1 truncate font-mono text-[11px] text-flare/80 line-through decoration-flare/60">− {l.last}</p>}
              <p className="mt-0.5 truncate font-mono text-[11px] text-moss">+ {l.now}</p>
            </div>
          </Abs>
        );
      })}

      {/* triage: the line every change must cross, and the log where the noise waits */}
      <Abs x={404} y={330} w={320} style={pose(step, { 0: { o: 0, t: "translateZ(30px)" }, 3: { o: 1 }, 4: { o: 0 } })}>
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-lamp/0 via-lamp/70 to-lamp/0" />
          <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-lamp">rules · gpt-oss-20b</span>
          <span className="h-px flex-1 bg-gradient-to-r from-lamp/0 via-lamp/70 to-lamp/0" />
        </div>
      </Abs>
      <Abs x={396} y={378} w={336} h={120} style={pose(step, { 0: { o: 0, t: "translateZ(0px)" }, 3: { o: 1 }, 4: { o: 0 } })}>
        <div className="flex h-full items-start rounded-xl border border-dashed border-white/15 px-3 pt-2.5">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-bone-3">Decision log · one click puts it back</p>
        </div>
      </Abs>

      {/* the card the model wrote */}
      <Abs x={CARD.x} y={CARD.y} w={CARD.w} h={CARD.h}
        style={pose(step, {
          0: { t: "translate3d(30px, 20px, 40px) rotateY(8deg)", o: 0 },
          4: { t: "translate3d(0,0,60px)", o: 1 },
          5: { t: "translate3d(0,0,0px)" },
          6: { t: `translate3d(${(W - CARD.w) / 2 - CARD.x}px, 0, 40px) scale(1.08)` },
        })}>
        <div className="flex h-full flex-col rounded-[18px] border border-white/[0.13] bg-gradient-to-b from-[#141b22] to-[#0e1318] p-4 shadow-[0_50px_100px_-40px_rgba(0,0,0,1),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-bone">Brightloom Code</span>
            <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-bone-2">pricing</span>
            <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-bone-3">scan 3</span>
          </div>
          <p className="mt-2.5 text-[12px] leading-[1.55] text-bone-2">{A.summary}</p>
          <div className="mt-2.5 space-y-1.5">
            {["Pro $25 /month", "Teams $48 /month per user"].map((q) => (
              <div key={q} className="flex items-center gap-2 rounded-md border-l-2 border-white/15 bg-white/[0.025] py-1 pl-2 pr-1.5">
                <span className="truncate font-mono text-[10.5px] text-bone-2">“{q}”</span>
                <span className="ml-auto shrink-0"><Check on={step >= 5} /></span>
              </div>
            ))}
          </div>
          <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.18em] text-bone-3">{step >= 6 ? "Which do you believe? none pre-selected" : "Competing explanations"}</p>
          <div className="relative mt-2 flex-1">
            {A.hypotheses.map((h, i) => {
              const slot = step >= 6 ? order.indexOf(i) : i;
              return (
                <div key={h.id} className="absolute inset-x-0 flex gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 py-2" style={{ top: slot * 58, transition: "top 900ms var(--ease-in-out-soft), opacity 600ms", opacity: step >= 4 ? 1 : 0, transitionDelay: step === 4 ? `${i * 140}ms` : "0ms" }}>
                  <span className={`mt-0.5 h-3 w-3 shrink-0 rounded-full border transition-colors duration-500 ${step >= 6 ? "border-bone/60" : "border-white/20"}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-[11.5px] font-medium text-bone">{h.label}</span>
                    <span className="mt-0.5 block truncate font-mono text-[9.5px] text-bone-3">watching: {h.tripwires[0].description.toLowerCase()}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="whitespace-nowrap rounded-md bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-bone/35">Act on it</span>
            <span className="whitespace-nowrap rounded-md border border-white/10 px-2.5 py-1 text-[11px] font-medium text-bone/35">Keep watching</span>
            <span className={`ml-auto whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.16em] transition-colors duration-500 ${step >= 6 ? "text-lamp" : "text-bone-3"}`}>locked until you choose</span>
          </div>
        </div>
      </Abs>

      {/* the quote check: threads from the card's quotes back to the page */}
      <svg className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} style={{ transition: "opacity 700ms", opacity: step === 5 ? 1 : 0 }} aria-hidden>
        {[{ from: 160, to: PAGE.y + 38 + 190 + 9 }, { from: 186, to: PAGE.y + 38 + 228 + 9 }].map((c, i) => (
          <path key={i} d={`M ${CARD.x} ${CARD.y + c.from} C ${CARD.x - 30} ${CARD.y + c.from}, ${PAGE.x + PAGE.w + 30} ${c.to}, ${PAGE.x + PAGE.w - 8} ${c.to}`} fill="none" stroke="#3fae7a" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.8" />
        ))}
      </svg>
    </div>
  );
}

export function PipelineStory() {
  const [step, setStep] = useState(0);
  const [scale, setScale] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const steps = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step));
    }, { rootMargin: "-48% 0px -48% 0px" });
    steps.current.forEach((el) => el && io.observe(el));
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setScale(Math.min(width / (W + 80), height / (H + 60), 1.25));
    });
    if (frame.current) ro.observe(frame.current);
    return () => { io.disconnect(); ro.disconnect(); };
  }, []);

  return (
    <div className="relative grid grid-cols-1 gap-x-12 lg:grid-cols-[1.25fr_0.75fr]">
      {/* the stage stays in view while the steps scroll past */}
      <div className="sticky top-14 z-0 h-[52vh] lg:top-0 lg:h-screen">
        <div ref={frame} className="relative flex h-full items-center justify-center" style={{ perspective: "1700px" }}>
          <div style={{ transform: `scale(${scale})`, transformStyle: "preserve-3d" }} aria-hidden>
            <Stage step={step} />
          </div>
          <p className="absolute bottom-6 left-0 right-0 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-bone-3 lg:bottom-10">
            Step {String(step + 1).padStart(2, "0")} / {String(STEP_COUNT).padStart(2, "0")} <span className="mx-2">·</span> the demo&apos;s pricing page
          </p>
        </div>
      </div>

      <ol className="relative z-10 lg:pb-[34vh] lg:pt-[6vh]">
        {STEPS.map((s, i) => (
          <li key={s.title} ref={(el) => { steps.current[i] = el; }} data-step={i}
            className={`flex min-h-[64vh] flex-col justify-center py-10 transition-opacity duration-500 lg:min-h-[78vh] ${step === i ? "opacity-100" : "opacity-30"}`}>
            <div className="rounded-2xl bg-night/80 p-5 backdrop-blur-sm lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-lamp">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="font-display mt-3 text-[2rem] leading-[1.08] text-bone sm:text-[2.3rem]">{s.title}</h3>
              <p className="mt-4 max-w-md text-[15px] leading-[1.7] text-bone-2">{s.body}</p>
              <p className="mt-5 inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[10.5px] text-bone-3">{s.code}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
