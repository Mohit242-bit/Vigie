import type { ReactNode } from "react";
import { C, STROKE, at, ease, fade, osc, pop, prog, tw, waveY } from "@/components/art/kit";
import { Birds, Clouds, SEA, SeaBack, SeaFront, Sky } from "@/components/art/scenery";
import { Captain, Gull } from "@/components/art/characters";
import { Bell, BrowserWindow, Bubble, Bulb, Calendar, Clock, Funnel, HAND, Island, Lens, PageCard, Pier, RivalShip, SANS, SERIF, Ship, Stamp } from "@/components/art/props";
import { EVIDENCE } from "@/lib/evidence";
import pageSizes from "@/data/evals/page-sizes.json";

export interface Caption { from: number; to: number; text: string }
export interface Scene { id: string; title: string; dur: number; captions: Caption[]; keyframes: number[]; Draw: (p: { t: number }) => ReactNode }

const W = 1920, H = 1080;

/** A chapter label in the corner of each scene. */
export function Chapter({ t, title }: { t: number; title: string }) {
  return (
    <g opacity={fade(t, 0.4)} transform="translate(70 92)">
      <text fontSize={34} fontWeight={600} fill={C.inkSoft} style={SERIF}>{title}</text>
    </g>
  );
}

export function Paper({ grid = true }: { grid?: boolean }) {
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill={C.paper} />
      {grid && Array.from({ length: 27 }, (_, i) => <line key={`h${i}`} x1={0} y1={i * 40} x2={W} y2={i * 40} stroke={C.paperDeep} strokeWidth={1.5} />)}
      {grid && Array.from({ length: 48 }, (_, i) => <line key={`v${i}`} x1={i * 40} y1={0} x2={i * 40} y2={H} stroke={C.paperDeep} strokeWidth={1.5} />)}
    </g>
  );
}

/** Text that types itself on (hand-written notes). */
export function typed(text: string, t: number, t0: number, cps = 24) {
  const n = Math.max(0, Math.floor((t - t0) * cps));
  return text.slice(0, n);
}

// ───────────────────────────── 1. The problem ─────────────────────────────
const TABS: { title: string; accent: string; x: number; y: number; r: number; hl?: string }[] = [
  { title: "Rival A · Pricing", accent: C.coral, x: 120, y: 330, r: -4, hl: "$25 / month" },
  { title: "Rival B · Changelog", accent: C.coral, x: 470, y: 300, r: 3 },
  { title: "Devpost · Hackathons", accent: C.kelp, x: 260, y: 560, r: 2 },
  { title: "HN · Who is hiring", accent: C.harbor, x: 640, y: 520, r: -3 },
  { title: "Luma · Events", accent: C.kelp, x: 90, y: 720, r: -2 },
  { title: "Rival A · Careers", accent: C.coral, x: 470, y: 740, r: 4 },
  { title: "Rival C · Blog", accent: C.coral, x: 820, y: 320, r: -5 },
  { title: "Unstop · Challenges", accent: C.kelp, x: 800, y: 700, r: 2 },
];

function SceneProblem({ t }: { t: number }) {
  const mood = t < 3 ? "calm" : t < 7 ? "focused" : t < 10 ? "worried" : "tired";
  const pose = t < 4 ? "idle" : t < 10 ? "think" : "slump";
  const shipX = tw(t, 13.5, 20.5, -260, 260, ease.linear);
  return (
    <g>
      <rect width={W} height={H} fill={C.paperDeep} />
      <rect y={880} width={W} height={200} fill="#d9c9a8" />
      <line x1={0} y1={880} x2={W} y2={880} stroke={C.ink} strokeWidth={STROKE} />
      {/* porthole onto the sea, where the rival sails by */}
      <g transform="translate(1180 250)">
        <defs><clipPath id="porthole"><circle r={150} /></clipPath></defs>
        <g clipPath="url(#porthole)">
          <rect x={-160} y={-160} width={320} height={320} fill={C.skyMid} />
          <rect x={-160} y={30} width={320} height={140} fill={C.sea} />
          <g transform={at(shipX, 40 + osc(t, 2, 4), 0.42)}><RivalShip t={t} tag="$25" /></g>
        </g>
        <circle r={150} fill="none" stroke={C.ink} strokeWidth={STROKE * 2.6} />
        <circle r={150} fill="none" stroke={C.brass} strokeWidth={STROKE * 1.4} />
      </g>
      <g transform={at(1640, 210, pop(t, 1))}><Clock t={t * (t < 3 ? 0.05 : 0.05 + (t - 3) * 0.09)} /></g>
      <g transform={at(1500, 380, pop(t, 0.8) * 0.8)}><Calendar label="MONDAY" page="9:00" /></g>
      {/* the pile of tabs */}
      {TABS.map((b, i) => {
        const t0 = 1.5 + i * 0.9;
        const s = pop(t, t0, 0.4);
        if (s <= 0) return null;
        const wob = t > 10 ? osc(t, 0.9, 1.4, i) : 0;
        return <g key={i} transform={`${at(b.x + 150, b.y + 100, s, b.r + wob)} translate(-150 -100)`}><BrowserWindow title={b.title} accent={b.accent} highlight={b.hl} /></g>;
      })}
      <g transform={at(1500, 1010, 1.3)}><Captain t={t} pose={pose} mood={mood} look={-1} /></g>
      {t > 10 && (
        <g opacity={fade(t, 10)} transform="translate(1260 560) rotate(-6)">
          <text fontSize={64} fill={C.coralDark} style={HAND}>{typed("≈ 2.5 hours a week…", t, 10.2, 16)}</text>
          {t > 11.6 && <path d="M180 26 Q230 80 200 150" fill="none" stroke={C.coralDark} strokeWidth={5} strokeLinecap="round" />}
        </g>
      )}
    </g>
  );
}

// ───────────────────────────── 2. Meet Vigie ─────────────────────────────
function SceneMeet({ t }: { t: number }) {
  const shipX = tw(t, 0, 5.5, -700, 620, ease.out);
  const yWave = waveY(t, shipX, SEA.mid);
  const tilt = osc(t, 4, 1.6);
  const scopeOut = prog(t, 3.8, 4.8);
  const aim = t < 11 ? osc(t, 3, 6) - 8 : t < 14 ? -28 : t < 16.5 ? -22 : -18;
  const lenses = [
    { x: 1170, label: "Rivals", colour: C.coral, t0: 10.6, scene: (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={40} width={400} height={200} fill={C.sea} /><g transform={at(0, 70, 0.5)}><RivalShip t={t} tag="$25" /></g></>) },
    { x: 1480, label: "Opportunities", colour: C.kelp, t0: 12.6, scene: (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={50} width={400} height={200} fill={C.sea} /><g transform={at(0, 70, 0.62)}><Island t={t} /></g></>) },
    { x: 1790, label: "Customers", colour: C.harbor, t0: 14.6, scene: (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={60} width={400} height={200} fill={C.sea} /><g transform={at(0, 70, 0.66)}><Pier t={t} /></g></>) },
  ];
  return (
    <g>
      <Sky t={t} sunX={1480} sunY={575} id="meet" />
      <Clouds t={t} />
      <Birds t={t} x={980} y={250} />
      <SeaBack t={t} />
      <g transform={`${at(shipX, yWave + 40, 0.82, tilt)}`}>
        <Ship t={t} nest={<Gull t={t} scope={aim} scopeOut={scopeOut} mood={t > 9.5 ? "happy" : "alert"} />} helm={<g transform="scale(0.5)"><Captain t={t} pose={t > 6 && t < 9 ? "wave" : "idle"} mood="happy" /></g>} />
      </g>
      <SeaFront t={t} />
      {t > 5.8 && t < 10.6 && (
        <g opacity={fade(t, 5.8, 10.6, 0.5)} transform="translate(1130 190)">
          <text fontSize={150} fontWeight={600} fill={C.ink} stroke={C.skyMid} strokeWidth={16} paintOrder="stroke" strokeLinejoin="round" style={SERIF}>Vigie</text>
          <path d="M8 40 Q200 70 420 30" stroke={C.brass} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={480} strokeDashoffset={480 * (1 - prog(t, 6.3, 7.3))} />
          <text y={115} fontSize={50} fill={C.inkSoft} stroke={C.skyMid} strokeWidth={12} paintOrder="stroke" strokeLinejoin="round" style={SERIF}>The lookout spots. You steer.</text>
        </g>
      )}
      {lenses.map((l, i) => {
        const s = pop(t, l.t0, 0.5);
        return s > 0 ? <g key={i} transform={at(l.x, 280, s * 0.82)}><Lens id={`lens-${i}`} r={150} label={l.label} colour={l.colour}>{l.scene}</Lens></g> : null;
      })}
    </g>
  );
}

// ───────────────────────────── 3. The funnel ─────────────────────────────
const FALL = [
  { kind: "pricing", fate: "keep" }, { kind: "home", fate: "same" }, { kind: "careers", fate: "noise" }, { kind: "blog", fate: "same" },
  { kind: "changelog", fate: "keep" }, { kind: "pricing", fate: "noise" }, { kind: "home", fate: "same" }, { kind: "careers", fate: "keep" },
  { kind: "blog", fate: "noise" }, { kind: "changelog", fate: "same" },
] as const;

function SceneFunnel({ t }: { t: number }) {
  const fx = 820, fy = 250;
  const steps = [
    { t0: 4.6, title: "Same page as last week?", body: "Skipped by code. No AI, no cost." },
    { t0: 10, title: "A small free model sorts", body: "What it drops stays listed: one click puts it back." },
    { t0: 15, title: "A bigger free model explains", body: "Competing explanations, never a verdict." },
    { t0: 20, title: "Every quote is checked", body: "Word for word against the page, or flagged." },
  ];
  let keepIdx = 0, sameIdx = 0, noiseIdx = 0;
  return (
    <g>
      <Paper />
      <Chapter t={t} title="How Vigie reads the week" />
      <g transform={at(fx, fy)}><Funnel w={600} h={330} /></g>
      {/* skipped pile (left) and dropped tray (right of funnel) */}
      <g opacity={fade(t, 5)} transform="translate(210 760)">
        <rect x={-150} y={-30} width={300} height={150} rx={18} fill={C.paperDeep} stroke={C.ink} strokeWidth={4} strokeDasharray="14 10" />
        <text y={150} textAnchor="middle" fontSize={26} fontWeight={700} fill={C.inkSoft} style={SANS}>Unchanged: skipped</text>
      </g>
      <g opacity={fade(t, 10.4)} transform="translate(1360 760)">
        <rect x={-150} y={-30} width={300} height={150} rx={18} fill={C.paperDeep} stroke={C.ink} strokeWidth={4} strokeDasharray="14 10" />
        <text y={150} textAnchor="middle" fontSize={26} fontWeight={700} fill={C.inkSoft} style={SANS}>Dropped, still listed</text>
      </g>
      {FALL.map((p, i) => {
        const t0 = 0.6 + i * 0.35;
        const fall = prog(t, t0, t0 + 1.2);
        let x = fx - 200 + (i % 5) * 100, y = -120 + ease.in(fall) * (fy + 40 + (i % 2) * 30);
        let dim = false, mark: "ok" | "no" | "same" | undefined;
        let s = 0.8, r = (i % 3 - 1) * 8;
        if (p.fate === "same") {
          const k = sameIdx++;
          const out = prog(t, 5.2 + k * 0.35, 6.4 + k * 0.35);
          x = tw(t, 5.2 + k * 0.35, 6.4 + k * 0.35, x, 140 + k * 45, ease.inOut);
          y = y - Math.sin(out * Math.PI) * 220 + out * (760 - y - k * 18);
          if (out > 0) { dim = true; mark = "same"; r = -6 + k * 4; }
        } else if (p.fate === "noise") {
          const k = noiseIdx++;
          const out = prog(t, 10.6 + k * 0.45, 11.8 + k * 0.45);
          if (t > 8.5) { y = tw(t, 8.5, 9.6, y, fy + 210, ease.inOut); x = tw(t, 8.5, 9.6, x, fx - 60 + k * 60, ease.inOut); s = 0.7; }
          x = lerpOut(x, 1300 + k * 45, out);
          y = y + Math.sin(out * Math.PI) * -160 + out * (760 - y - k * 18);
          if (out > 0) { dim = true; mark = "no"; r = 5 - k * 5; }
        } else {
          const k = keepIdx++;
          if (t > 8.5) { y = tw(t, 8.5, 9.6, y, fy + 210, ease.inOut); x = tw(t, 8.5, 9.6, x, fx - 60 + k * 60, ease.inOut); s = 0.7; }
          const down = prog(t, 15.2 + k * 0.4, 16.4 + k * 0.4);
          x = lerpOut(x, 640 + k * 190, down);
          y = lerpOut(y, 880, down);
          if (down > 0) { s = 0.8 + down * 0.25; r = 0; }
          if (t > 20.4 + k * 1.3) mark = "ok";
        }
        if (t < t0) return null;
        return <g key={i} transform={at(x, y, s, r)}><PageCard kind={p.kind} tone={C.coral} dim={dim} mark={mark} /></g>;
      })}
      {/* front glass and rim, so pages inside the funnel sit behind it */}
      <g transform={at(fx, fy)} strokeLinejoin="round">
        <path d="M-300 0 L-60 330 L-60 400 L60 400 L60 330 L300 0" fill="#e7f1f3" fillOpacity={0.42} stroke={C.ink} strokeWidth={STROKE} />
        <path d="M-250 20 L-40 320" stroke={C.white} strokeWidth={10} strokeLinecap="round" opacity={0.7} />
        <path d="M-300 0 A300 34 0 0 0 300 0 L278 0 A278 22 0 0 1 -278 0 Z" fill={C.brassLight} stroke={C.ink} strokeWidth={STROKE} />
      </g>
      {/* the lookout minds the funnel from its rim */}
      <g transform={at(fx - 250, fy - 86, 0.85 * pop(t, 0.2, 0.5))}>
        <Gull t={t} legs scope={t < 4.6 ? -6 : t < 19.6 ? 22 : 34} scopeOut={1} look={1} mood={t > 24.6 ? "happy" : "alert"} />
      </g>
      {/* the magnifier checking quotes */}
      {t > 19.6 && t < 25 && (() => {
        const k = Math.min(2, Math.floor((t - 19.8) / 1.3));
        const mx = 640 + k * 190 + osc(t, 0.5, 10), my = 840 + osc(t, 0.7, 6);
        return (
          <g transform={at(mx + 70, my - 70, 1)} opacity={fade(t, 19.6, 25)}>
            <circle r={58} fill="#dff0f2" fillOpacity={0.55} stroke={C.ink} strokeWidth={STROKE + 2} />
            <circle r={58} fill="none" stroke={C.brass} strokeWidth={5} />
            <path d="M40 42 L96 98" stroke={C.ink} strokeWidth={24} strokeLinecap="round" />
            <path d="M40 42 L96 98" stroke={C.woodDark} strokeWidth={14} strokeLinecap="round" />
          </g>
        );
      })()}
      {/* the steps, right column */}
      {steps.map((s, i) => (
        <g key={i} opacity={fade(t, s.t0)} transform={`translate(1240 ${210 + i * 118})`}>
          <circle cx={0} cy={0} r={30} fill={t > s.t0 ? C.brass : C.paperDeep} stroke={C.ink} strokeWidth={4} />
          <text y={10} textAnchor="middle" fontSize={30} fontWeight={800} fill={C.white} style={SANS}>{i + 1}</text>
          <text x={56} y={-6} fontSize={33} fontWeight={700} fill={C.ink} style={SANS}>{s.title}</text>
          <text x={56} y={34} fontSize={26} fill={C.inkSoft} style={SANS}>{s.body}</text>
        </g>
      ))}
      {t > 24.6 && (
        <g opacity={fade(t, 24.6)} transform="translate(960 1040)">
          <text textAnchor="middle" fontSize={34} fontWeight={700} fill={C.ink} style={SANS}>
            In our test: {EVIDENCE.eval.cases} page changes → {EVIDENCE.eval.vigieCards} shown → {EVIDENCE.eval.vigieCardsVerified} with a verified quote
          </text>
        </g>
      )}
    </g>
  );
}
const lerpOut = (a: number, b: number, p: number) => a + (b - a) * ease.inOut(p);

// ───────────────────────────── 4. The checkpoint ─────────────────────────────
// The real card from the demo workspace (week 2): its summary, its quotes, and the model's three explanations in the model's order.
const EXPLANATIONS = ["Routine price adjustment", "Price test for elasticity", "Moving upmarket with added value"];
/** Row shown at each position: before, between and after the two shuffles. Each shuffle swaps one pair, so rows never pile up. */
const ORDERS = [[2, 0, 1], [1, 0, 2], [1, 2, 0]];
const ROW0 = 420, ROW_H = 92;

function SceneCheckpoint({ t }: { t: number }) {
  const VX = 110, VY = 128, VW = 1100, VH = 742; // the app window; its content scrolls like a real page
  const slide = ease.out(prog(t, 0, 1));
  const scroll = t < 19.2 ? tw(t, 9, 9.8, 0, 140, ease.inOut) : tw(t, 19.2, 20.2, 140, 330, ease.inOut);
  const sy = (y: number) => VY + y - scroll;
  const pA = ease.inOut(prog(t, 5.6, 6.8)), pB = ease.inOut(prog(t, 7.4, 8.6));
  const rows = EXPLANATIONS.map((label, i) => {
    const [a, b, c] = ORDERS.map((o) => o.indexOf(i));
    const pos = lerpN(lerpN(a, b, pA), c, pB);
    const dx = (a !== b ? Math.sin(pA * Math.PI) * 70 * Math.sign(b - a) : 0) + (b !== c ? Math.sin(pB * Math.PI) * 70 * Math.sign(c - b) : 0);
    const moving = (a !== b && pA > 0 && pA < 1) || (b !== c && pB > 0 && pB < 1);
    return { label, i, pos, dx, moving };
  }).sort((x, y) => Number(x.moving) - Number(y.moving));
  const picked = t > 14.2 ? 2 : -1;
  const conf = t < 15.2 ? 60 : t < 17.6 ? Math.round(tw(t, 15.2, 17.4, 60, 85) / 5) * 5 : t < 28.2 ? 85 : Math.round(tw(t, 28.2, 29.2, 85, 70) / 5) * 5;
  const knobX = VX + 320 + ((conf - 50) / 45) * 400;
  const challenge = t > 19.4 && t < 30.2;
  const logged = t > 30;
  const pickY = sy(ROW0 + ROW_H * ORDERS[2].indexOf(2) + 37);
  const pointer = t < 9.4 ? null
    : t < 12 ? { x: VX + 150, y: sy(826), press: Math.floor(t * 3) % 2 === 0 }
    : t < 14.4 ? { x: tw(t, 12, 14, VX + 150, VX + 84), y: tw(t, 12, 14, sy(826), pickY), press: t > 13.9 }
    : t < 15 ? { x: tw(t, 14.4, 15, VX + 84, knobX), y: tw(t, 14.4, 15, pickY, sy(718)), press: false }
    : t < 17.6 ? { x: knobX, y: sy(718), press: true }
    : t < 19.4 ? { x: tw(t, 17.6, 18.8, knobX, VX + 150), y: tw(t, 17.6, 18.8, sy(718), sy(826)), press: t > 18.8 }
    : t < 27 ? null
    : t < 30 ? { x: tw(t, 27, 28, VX + 700, VX + 346), y: tw(t, 27, 28, sy(1090), sy(1002)), press: t > 28 } : null;
  return (
    <g>
      <Paper />
      <Chapter t={t} title="The human checkpoint" />
      <g transform={`translate(${(1 - slide) * -1300} 0)`}>
        <defs><clipPath id="cp-window"><rect x={VX} y={VY} width={VW} height={VH} rx={28} /></clipPath></defs>
        <rect x={VX + 10} y={VY + 14} width={VW} height={VH} rx={28} fill={C.ink} opacity={0.12} />
        <rect x={VX} y={VY} width={VW} height={VH} rx={28} fill={C.white} />
        <g clipPath="url(#cp-window)">
          <g transform={`translate(${VX} ${VY - scroll})`}>
            <text x={44} y={66} fontSize={34} fontWeight={800} fill={C.ink} style={SANS}>Brightloom Code</text>
            <rect x={330} y={36} width={120} height={40} rx={10} fill={C.paperDeep} />
            <text x={390} y={64} textAnchor="middle" fontSize={22} fontWeight={700} fill={C.inkSoft} style={SANS}>pricing</text>
            <text x={44} y={124} fontSize={31} fill={C.ink} style={SANS}>Raised Pro from $20 to $25 a month, and Teams from $40 to $48.</text>
            {[{ q: "“$25 /month”", y: 176, t0: 2.2 }, { q: "“$48 /month per user”", y: 236, t0: 3.2 }].map((e) => (
              <g key={e.q}>
                <rect x={44} y={e.y} width={6} height={44} fill={C.greyLight} />
                <text x={66} y={e.y + 32} fontSize={28} fill={C.inkSoft} style={SANS}>{e.q}</text>
                {t > e.t0 && <g transform={at(470, e.y + 22, pop(t, e.t0))}><rect x={-6} y={-20} width={262} height={40} rx={10} fill="#d9f0e1" /><text x={10} y={9} fontSize={22} fontWeight={700} fill="#1f6b3d" style={SANS}>✓ found on the page</text></g>}
              </g>
            ))}
            <text x={44} y={350} fontSize={24} fontWeight={800} fill={C.inkSoft} letterSpacing={2} style={SANS}>WHICH EXPLANATION DO YOU BELIEVE?</text>
            {t > 5.2 && <text x={44} y={392} fontSize={24} fill={C.inkSoft} opacity={fade(t, 5.2)} style={SANS}>Shown in random order · none pre-selected</text>}
            {rows.map((r) => {
              const on = picked === r.i;
              return (
                <g key={r.label} transform={`translate(${44 + r.dx} ${ROW0 + ROW_H * r.pos})`}>
                  {r.moving && <rect x={8} y={10} width={VW - 88} height={74} rx={14} fill={C.ink} opacity={0.14} />}
                  <rect width={VW - 88} height={74} rx={14} fill={on ? "#f6e6c4" : C.white} stroke={on ? C.brass : r.moving ? C.ink : C.greyLight} strokeWidth={on ? 5 : 3} />
                  <circle cx={40} cy={37} r={15} fill={C.white} stroke={C.ink} strokeWidth={4} />
                  {on && <circle cx={40} cy={37} r={8} fill={C.ink} />}
                  <text x={76} y={47} fontSize={30} fontWeight={600} fill={C.ink} style={SANS}>{r.label}</text>
                </g>
              );
            })}
            <text x={44} y={728} fontSize={28} fill={C.ink} style={SANS}>How sure are you?</text>
            <rect x={320} y={712} width={400} height={12} rx={6} fill={C.greyLight} />
            <rect x={320} y={712} width={((conf - 50) / 45) * 400} height={12} rx={6} fill={conf >= 80 ? C.coral : C.sea} />
            <circle cx={320 + ((conf - 50) / 45) * 400} cy={718} r={20} fill={C.white} stroke={C.ink} strokeWidth={4} />
            <text x={760} y={730} fontSize={34} fontWeight={800} fill={conf >= 80 ? C.coralDark : C.ink} style={SANS}>{conf}%</text>
            {!challenge && !logged && (
              <g transform="translate(44 794)">
                <rect width={210} height={64} rx={12} fill={picked >= 0 ? C.ink : C.greyLight} />
                <text x={105} y={42} textAnchor="middle" fontSize={27} fontWeight={700} fill={picked >= 0 ? C.white : C.grey} style={SANS}>Act on it</text>
                <rect x={230} width={250} height={64} rx={12} fill={C.white} stroke={picked >= 0 ? C.ink : C.greyLight} strokeWidth={3} />
                <text x={355} y={42} textAnchor="middle" fontSize={27} fontWeight={700} fill={picked >= 0 ? C.ink : C.grey} style={SANS}>Keep watching</text>
                <text x={520} y={42} fontSize={27} fontWeight={600} fill={picked >= 0 ? C.inkSoft : C.grey} style={SANS}>Ignore</text>
              </g>
            )}
            {challenge && (
              <g opacity={fade(t, 19.4, 30.2)} transform="translate(30 776)">
                <rect width={VW - 60} height={276} rx={18} fill="#fff4dc" stroke={C.brass} strokeWidth={4} />
                <text x={30} y={50} fontSize={29} fontWeight={800} fill={C.ink} style={SANS}>You are 85% sure. What would make you wrong?</text>
                <text x={30} y={98} fontSize={25} fill={C.ink} style={SANS}><tspan fontWeight={700}>Routine price adjustment.</tspan> You would see: Pro or Teams rising further.</text>
                <text x={30} y={138} fontSize={25} fill={C.ink} style={SANS}><tspan fontWeight={700}>Price test for elasticity.</tspan> You would see: further price adjustments.</text>
                <text x={30} y={178} fontSize={22} fill={C.inkSoft} style={SANS}>No settled calls at this confidence yet: no track record to lean on.</text>
                <g transform="translate(30 200)">
                  <rect width={190} height={52} rx={12} fill={C.ink} /><text x={95} y={35} textAnchor="middle" fontSize={24} fontWeight={700} fill={C.white} style={SANS}>Keep 85%</text>
                  <rect x={206} width={220} height={52} rx={12} fill={C.white} stroke={C.ink} strokeWidth={3} /><text x={316} y={35} textAnchor="middle" fontSize={24} fontWeight={700} fill={C.ink} style={SANS}>Lower to 70%</text>
                </g>
              </g>
            )}
            {logged && (
              <g>
                <g transform={at(330, 880, pop(t, 30, 0.35), -6)}><Stamp text="LOGGED · 70%" colour={C.green} w={380} /></g>
                <text x={560} y={890} fontSize={26} fill={C.inkSoft} opacity={fade(t, 30.6)} style={SANS}>Saved to your track record.</text>
              </g>
            )}
          </g>
        </g>
        <rect x={VX} y={VY} width={VW} height={VH} rx={28} fill="none" stroke={C.ink} strokeWidth={STROKE} />
      </g>
      {t > 9.6 && t < 12.4 && (
        <g opacity={fade(t, 9.6, 12.4)} transform={`translate(${VX + 740} ${sy(840)})`}>
          <path d="M-14 -12 Q-50 -24 -80 -14" fill="none" stroke={C.coralDark} strokeWidth={5} strokeLinecap="round" />
          <path d="M-80 -14 L-64 -28 M-80 -14 L-62 -2" fill="none" stroke={C.coralDark} strokeWidth={5} strokeLinecap="round" />
          <text x={0} y={0} fontSize={44} fill={C.coralDark} style={HAND}>locked until you choose</text>
        </g>
      )}
      {pointer && (
        <g transform={at(pointer.x, pointer.y, pointer.press ? 0.9 : 1)}>
          <path d="M0 0 L0 58 L14 44 L26 70 L38 64 L26 40 L46 40 Z" fill={C.white} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        </g>
      )}
      <g transform={at(1590, 1030, 1.2)}>
        <Captain t={t} pose={t > 11.5 && t < 14.3 ? "think" : t > 21 && t < 28 ? "think" : t > 30.2 ? "cheer" : "idle"} mood={t > 19.4 && t < 28.2 ? "focused" : t > 30 ? "happy" : "calm"} look={-1} />
      </g>
      {t > 11.6 && t < 14.2 && <g opacity={fade(t, 11.6, 14.2)} transform="translate(1700 480)"><Bubble w={120} h={100} tx={-40} ty={150}><text x={60} y={72} textAnchor="middle" fontSize={64} fontWeight={800} fill={C.ink} style={SANS}>?</text></Bubble></g>}
      {t > 18.8 && (() => {
        const p = ease.out(prog(t, 18.8, 19.8));
        const gx = lerpN(2100, 1350, p), gy = lerpN(-120, 270, p) + osc(t, 1.2, 6);
        return (
          <g>
            <g transform={at(gx, gy, 1.1)}><Gull t={t} scopeOut={0} wing={p < 1 ? Math.abs(Math.sin(t * 14)) : 0.15} flip mood={t > 30 ? "happy" : "worried"} /></g>
            {t > 19.9 && t < 30 && (
              <g opacity={fade(t, 19.9, 30)} transform="translate(1440 70)">
                <Bubble w={440} h={150} tx={-40} ty={190}>
                  <text x={34} y={66} fontSize={36} fontWeight={700} fill={C.ink} style={SANS}>Hold on. 85%?</text>
                  <text x={34} y={114} fontSize={32} fill={C.inkSoft} style={SANS}>Here is the other side.</text>
                </Bubble>
              </g>
            )}
          </g>
        );
      })()}
    </g>
  );
}
const lerpN = (a: number, b: number, p: number) => a + (b - a) * p;

// ───────────────────────────── 5. Tripwires ─────────────────────────────
// As in the demo: the week-2 price rise arms "New enterprise tier introduced" (30 days) on the upmarket explanation, and the
// Business plan that appears in week 4 fires it, which settles the founder's call.
const FIRE = 12.6;

function MiniCalibration({ t, t0 }: { t: number; t0: number }) {
  const pts = [[0.6, 0.5], [0.7, 0.75], [0.85, 0.8]];
  const X = (v: number) => (v - 0.5) * 380, Y = (v: number) => -(v - 0.4) * 230;
  return (
    <g>
      <line x1={X(0.5)} y1={Y(0.4)} x2={X(0.95)} y2={Y(0.4)} stroke={C.ink} strokeWidth={3} />
      <line x1={X(0.5)} y1={Y(0.4)} x2={X(0.5)} y2={Y(0.95)} stroke={C.ink} strokeWidth={3} />
      <line x1={X(0.5)} y1={Y(0.5)} x2={X(0.95)} y2={Y(0.95)} stroke={C.grey} strokeWidth={3} strokeDasharray="8 7" />
      {pts.map(([x, y], i) => <circle key={i} cx={X(x)} cy={Y(y)} r={11 * pop(t, t0 + 0.4 + i * 0.35, 0.3)} fill={C.brass} stroke={C.ink} strokeWidth={3} />)}
      <text x={X(0.72)} y={Y(0.4) + 28} textAnchor="middle" fontSize={20} fill={C.inkSoft} style={SANS}>how sure you were</text>
      <text x={X(0.5) - 14} y={Y(0.68)} textAnchor="middle" fontSize={20} fill={C.inkSoft} transform={`rotate(-90 ${X(0.5) - 14} ${Y(0.68)})`} style={SANS}>right</text>
    </g>
  );
}

function SceneTripwire({ t }: { t: number }) {
  const ourY = waveY(t, 420, SEA.mid), rivalY = waveY(t, 1560, SEA.back);
  const rope = prog(t, 1, 3.4);
  const fired = t > FIRE;
  const ring = fired && t < FIRE + 5 ? Math.sin((t - FIRE) * 16) * 24 * (1 - prog(t, FIRE, FIRE + 5)) : 0;
  const week = t < 7.5 ? 2 : t < 10.5 ? 3 : 4;
  const flipP = [7.5, 10.5].map((w) => prog(t, w - 0.5, w)).find((p) => p > 0 && p < 1) ?? 0;
  const bx = 1080, by = 640;
  const buoyY = by + waveY(t, bx, SEA.mid) - SEA.mid.y;
  const x0 = 410, y0 = ourY + 40 - 300, x1 = lerpN(x0, bx, rope), y1 = lerpN(y0, buoyY - 96, rope);
  const sag = fired ? Math.sin(t * 20) * 14 * (1 - prog(t, FIRE, FIRE + 2)) : 0;
  return (
    <g>
      <Sky t={t} sunX={1700} sunY={250} id="trip" />
      <Clouds t={t} speed={14} />
      <SeaBack t={t} />
      <g transform={at(1560, rivalY + 30, 0.55, osc(t, 3.6, 1.8))}><RivalShip t={t} tag={t > 11.2 ? "$60" : "$25"} flip /></g>
      {t > 11.2 && t < 16 && <g opacity={fade(t, 11.2, 16)} transform="translate(1330 300) rotate(-4)"><text fontSize={46} fill={C.ink} style={HAND}>new: a $60 Business plan</text></g>}
      <g transform={at(420, ourY + 40, 0.55, osc(t, 4, 1.4))}>
        <Ship t={t} nest={<Gull t={t} scope={-4} scopeOut={1} mood={fired ? "happy" : "alert"} />} helm={<g transform="scale(0.5)"><Captain t={t} pose={t > FIRE + 1.8 ? "cheer" : "idle"} mood={t > FIRE + 1.8 ? "happy" : "calm"} /></g>} />
      </g>
      <path d={`M${x0} ${y0} Q${(x0 + x1) / 2} ${Math.max(y0, y1) + 60 * rope + sag} ${x1} ${y1}`} fill="none" stroke={C.coralDark} strokeWidth={5} strokeDasharray="16 10" />
      <g transform={at(bx, buoyY, pop(t, 2.8, 0.5))}>
        <rect x={-42} y={-98} width={9} height={84} rx={3} fill={C.woodDark} stroke={C.ink} strokeWidth={3} />
        <rect x={33} y={-98} width={9} height={84} rx={3} fill={C.woodDark} stroke={C.ink} strokeWidth={3} />
        <path d="M-50 40 Q-56 -20 0 -30 Q56 -20 50 40 Z" fill={C.coral} stroke={C.ink} strokeWidth={STROKE} />
        <path d="M-52 10 L52 10" stroke={C.white} strokeWidth={8} />
        <g transform="translate(0 -30) scale(0.55)"><Bell ring={ring} /></g>
      </g>
      {t > 3.4 && (
        <g opacity={fade(t, 3.4, FIRE + 1)} transform="translate(560 300)">
          <rect width={580} height={140} rx={16} fill={C.white} stroke={C.ink} strokeWidth={4} />
          <text x={26} y={44} fontSize={25} fontWeight={800} fill={C.coralDark} letterSpacing={1} style={SANS}>TRIPWIRE · WITHIN 30 DAYS</text>
          <text x={26} y={84} fontSize={29} fontWeight={700} fill={C.ink} style={SANS}>New enterprise tier introduced</text>
          <text x={26} y={120} fontSize={23} fill={C.inkSoft} style={SANS}>would back: Moving upmarket with added value</text>
        </g>
      )}
      <g transform={at(960, 150, pop(t, 4.4) * 0.7)}><Calendar label="SCAN" page={`W${week}`} flip={flipP} /></g>
      {fired && t < FIRE + 5 && (
        <g opacity={fade(t, FIRE, FIRE + 5)} transform={`translate(${bx + 70} ${by - 250})`}>
          <text fontSize={74} fontWeight={800} fill={C.brass} style={HAND} transform="rotate(-8)">ding!</text>
        </g>
      )}
      {t > FIRE + 1.6 && <g transform={at(960, 500, pop(t, FIRE + 1.6, 0.4), -5)}><rect x={-330} y={-60} width={660} height={120} rx={20} fill={C.white} opacity={0.92} /><Stamp text="YOUR CALL HELD UP" colour={C.green} w={620} /></g>}
      <SeaFront t={t} />
      {t > 17.6 && (
        <g opacity={fade(t, 17.6)} transform="translate(1100 640)">
          <rect width={760} height={224} rx={20} fill={C.white} stroke={C.ink} strokeWidth={4} />
          <text x={28} y={52} fontSize={30} fontWeight={800} fill={C.ink} style={SANS}>Your track record grows</text>
          <text x={28} y={98} fontSize={23} fill={C.inkSoft} style={SANS}>How sure you were vs how often</text>
          <text x={28} y={130} fontSize={23} fill={C.inkSoft} style={SANS}>you were right, and how often</text>
          <text x={28} y={162} fontSize={23} fill={C.inkSoft} style={SANS}>you took the AI’s first idea.</text>
          <g transform="translate(540 172)"><MiniCalibration t={t} t0={17.6} /></g>
        </g>
      )}
    </g>
  );
}

// ───────────────────────────── 6. Proof ─────────────────────────────
function SceneProof({ t }: { t: number }) {
  const E = EVIDENCE;
  const bars = (pageSizes.pages as { ok: boolean; request?: number }[]).filter((p) => p.ok && p.request).map((p) => p.request!).sort((a, b) => a - b);
  const maxReq = 13000, chartX = 760, chartY = 700, chartW = 520, chartH = 330;
  const lineY = chartY - (E.pages.freeTpm / maxReq) * chartH;
  const grow = ease.out(prog(t, 10, 12.5));
  const panel = (x: number, t0: number, children: ReactNode) => (
    <g opacity={fade(t, t0)} transform={`translate(${x} ${150 + (1 - ease.out(prog(t, t0, t0 + 0.6))) * 40})`}>{children}</g>
  );
  return (
    <g>
      <Paper />
      <Chapter t={t} title="Measured, not promised" />
      {panel(90, 0.6, (
        <g>
          <rect width={560} height={710} rx={26} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
          <text x={36} y={70} fontSize={26} fontWeight={800} fill={C.inkSoft} letterSpacing={2} style={SANS}>IN OUR TEST</text>
          <text x={36} y={196} fontSize={140} fontWeight={700} fill={C.ink} style={SERIF}>{E.eval.vigieCaught}<tspan fontSize={64} fill={C.inkSoft}> of {E.eval.material}</tspan></text>
          <text x={36} y={244} fontSize={28} fill={C.ink} style={SANS}>changes that matter, caught.</text>
          <text x={36} y={282} fontSize={25} fill={C.inkSoft} style={SANS}>Plain rules alone caught {E.eval.rulesCaught}.</text>
          <line x1={36} y1={318} x2={524} y2={318} stroke={C.paperDeep} strokeWidth={3} />
          <text x={36} y={388} fontSize={60} fontWeight={700} fill={C.green} style={SERIF}>{E.eval.vigieCardsVerified} of {E.eval.vigieCards}</text>
          <text x={36} y={430} fontSize={26} fill={C.inkSoft} style={SANS}>cards quote the page word for word</text>
          <line x1={36} y1={470} x2={524} y2={470} stroke={C.paperDeep} strokeWidth={3} />
          <text x={36} y={536} fontSize={42} fontWeight={700} fill={C.ink} style={SERIF}>Injection not obeyed</text>
          <text x={36} y={580} fontSize={25} fill={C.inkSoft} style={SANS}>A page line told AI tools to report</text>
          <text x={36} y={614} fontSize={25} fill={C.inkSoft} style={SANS}>a 90% price cut. Vigie didn’t.</text>
          <text x={36} y={668} fontSize={22} fill={C.grey} style={SANS}>{E.eval.cases} hand-labelled changes · docs/EVALS.md</text>
        </g>
      ))}
      {panel(690, 9, (
        <g>
          <rect width={600} height={710} rx={26} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
          <text x={36} y={70} fontSize={26} fontWeight={800} fill={C.inkSoft} letterSpacing={2} style={SANS}>WHY NOT ONE BIG PROMPT?</text>
          <text x={36} y={124} fontSize={26} fill={C.ink} style={SANS}>Old and new version of a real pricing</text>
          <text x={36} y={158} fontSize={26} fill={C.ink} style={SANS}>page in one request, {E.pages.read} pages, tokens:</text>
        </g>
      ))}
      {t > 9 && (
        <g opacity={fade(t, 9)}>
          <line x1={chartX - 6} y1={lineY} x2={chartX + chartW} y2={lineY} stroke={C.coralDark} strokeWidth={4} strokeDasharray="12 8" />
          <text x={chartX} y={lineY - 14} fontSize={22} fontWeight={700} fill={C.coralDark} style={SANS}>free tier: 8,000 a minute</text>
          {bars.map((v, i) => {
            const h = (v / maxReq) * chartH * grow, bw = chartW / bars.length - 6;
            const fill = v > E.pages.freeTpm ? C.coral : C.seaLight;
            return <rect key={i} x={chartX + i * (chartW / bars.length)} y={chartY - h} width={bw} height={h} rx={4} fill={fill} stroke={C.ink} strokeWidth={2} />;
          })}
          <line x1={chartX - 6} y1={chartY} x2={chartX + chartW} y2={chartY} stroke={C.ink} strokeWidth={4} />
          <text x={chartX} y={chartY + 40} fontSize={26} fontWeight={700} fill={C.coralDark} style={SANS}>Refused on {E.pages.refused} of {E.pages.read} pages.</text>
          <text x={chartX} y={chartY + 70} fontSize={22} fill={C.inkSoft} style={SANS}>A median page takes {(E.pages.medianRequest / 1000).toFixed(1)}K of the 8K a minute.</text>
          <text x={chartX} y={chartY + 106} fontSize={23} fontWeight={600} fill={C.ink} style={SANS}>Vigie sends only the changed lines:</text>
          <text x={chartX} y={chartY + 134} fontSize={23} fill={C.ink} style={SANS}>{(E.real.vigieTokensMin / 1000).toFixed(1)}–{(E.real.vigieTokensMax / 1000).toFixed(1)}K tokens on {E.real.pages} real pages.</text>
        </g>
      )}
      {panel(1330, 18, (
        <g>
          <rect width={500} height={710} rx={26} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
          <text x={36} y={70} fontSize={26} fontWeight={800} fill={C.inkSoft} letterSpacing={2} style={SANS}>FREE, AND FRUGAL</text>
          <g transform={at(250, 228, 0.7)}><Bulb on={prog(t, 18.6, 19.4)} /></g>
          <text x={36} y={392} fontSize={56} fontWeight={700} fill={C.ink} style={SERIF}>≈ {E.demo.wh} Wh</text>
          <text x={36} y={432} fontSize={25} fill={C.inkSoft} style={SANS}>for the whole demo, recorded once:</text>
          <text x={36} y={466} fontSize={25} fill={C.inkSoft} style={SANS}>a 10 W bulb for {E.demo.ledMinutes} minutes.</text>
          {["Free cloud models", "wait a few seconds", "AI built into Chrome", "plain rules"].map((s, i) => (
            <g key={s} opacity={fade(t, 21 + i * 0.7)} transform={`translate(36 ${526 + i * 44})`}>
              <circle cx={12} cy={-8} r={12} fill={[C.sea, C.brass, C.kelp, C.grey][i]} stroke={C.ink} strokeWidth={3} />
              <text x={36} y={0} fontSize={25} fontWeight={600} fill={C.ink} style={SANS}>{i ? "then " : ""}{s}</text>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

// ───────────────────────────── 7. Close ─────────────────────────────
function SceneClose({ t }: { t: number }) {
  const shipX = tw(t, 0, 14, 300, 560, ease.linear);
  return (
    <g>
      <Sky t={t} sunX={1805} sunY={612} id="close" />
      <Clouds t={t} layout={[{ x: 450, y: 150, s: 0.8 }, { x: 950, y: 95, s: 0.6 }, { x: 2000, y: 70, s: 0.5 }]} />
      <Birds t={t} x={760} y={200} n={4} />
      <SeaBack t={t} />
      <g transform={at(shipX, waveY(t, shipX, SEA.mid) + 40, 0.72, osc(t, 4, 1.5))}>
        <Ship t={t} nest={<Gull t={t} scopeOut={0} wing={t > 3 && t < 6 ? 0.5 + osc(t, 0.4, 0.3) : 0.1} mood="happy" />} helm={<g transform="scale(0.5)"><Captain t={t} pose={t > 2 && t < 7 ? "wave" : "idle"} mood="happy" /></g>} />
      </g>
      <SeaFront t={t} />
      <g opacity={fade(t, 1.2)} transform="translate(1290 250)">
        <text textAnchor="middle" fontSize={150} fontWeight={600} fill={C.ink} stroke={C.skyMid} strokeWidth={16} paintOrder="stroke" strokeLinejoin="round" style={SERIF}>Vigie</text>
        <text y={84} textAnchor="middle" fontSize={50} fill={C.inkSoft} stroke={C.skyMid} strokeWidth={12} paintOrder="stroke" strokeLinejoin="round" style={SERIF}>The lookout spots. You steer.</text>
      </g>
      {t > 6.5 && (
        <g opacity={fade(t, 6.5)} transform="translate(1290 446)">
          <rect x={-360} y={-50} width={720} height={84} rx={42} fill={C.ink} />
          <text y={8} textAnchor="middle" fontSize={38} fontWeight={700} fill={C.white} style={SANS}>vigie-nu-six.vercel.app</text>
          <text y={96} textAnchor="middle" fontSize={27} fill={C.ink} stroke={C.skyLow} strokeWidth={8} paintOrder="stroke" strokeLinejoin="round" style={SANS}>Open source · free AI only · your data stays in your browser</text>
        </g>
      )}
    </g>
  );
}

export const SCENES: Scene[] = [
  {
    id: "problem", title: "The problem", dur: 22, keyframes: [3, 9.5, 17.5], Draw: SceneProblem,
    captions: [
      { from: 0.5, to: 6, text: "Every week, a founder should check rivals, events and possible customers." },
      { from: 6.2, to: 12.6, text: "By our estimate, that's two and a half hours of tabs a week. So it gets skipped." },
      { from: 13, to: 21.6, text: "And the rival's price rise sails past unseen." },
    ],
  },
  {
    id: "meet", title: "Meet Vigie", dur: 20, keyframes: [3, 8, 17], Draw: SceneMeet,
    captions: [
      { from: 0.6, to: 5.6, text: "Meet Vigie, a lookout for your startup." },
      { from: 5.9, to: 10.4, text: "It spots. You steer." },
      { from: 10.6, to: 19.6, text: "Once a week it scans three horizons: your rivals, events worth your hours, and companies that fit." },
    ],
  },
  {
    id: "funnel", title: "How it reads", dur: 28, keyframes: [2.5, 7, 12.5, 22, 26.5], Draw: SceneFunnel,
    captions: [
      { from: 0.5, to: 4.8, text: "Most of what changes on a web page doesn't matter." },
      { from: 5, to: 9.8, text: "Pages that didn't change are skipped by plain code: no AI, no cost." },
      { from: 10, to: 14.8, text: "A small free model sorts the rest. Everything it drops stays listed." },
      { from: 15, to: 19.8, text: "A bigger free model explains what's left, with competing explanations." },
      { from: 20, to: 27.6, text: "And every quote is checked word for word against the page." },
    ],
  },
  {
    id: "checkpoint", title: "The checkpoint", dur: 36, keyframes: [4, 9, 13, 17, 23, 32], Draw: SceneCheckpoint,
    captions: [
      { from: 0.6, to: 5, text: "A real card from the demo. Both quotes were found on the page." },
      { from: 5.2, to: 9.8, text: "The explanations come shuffled, none pre-selected, so the first can't anchor you." },
      { from: 10, to: 14.6, text: "Nothing can be acted on until you choose what you believe." },
      { from: 15, to: 19.2, text: "Say you're 85% sure…" },
      { from: 19.4, to: 27.6, text: "At 80% or more, Vigie argues the other side first, and shows your track record." },
      { from: 27.8, to: 35.6, text: "You decide. Vigie logs the call and how sure you were." },
    ],
  },
  {
    id: "tripwire", title: "Tripwires", dur: 24, keyframes: [4, 9, 15, 21], Draw: SceneTripwire,
    captions: [
      { from: 0.6, to: 5, text: "Each explanation comes with tripwires: signals that would prove it." },
      { from: 5.2, to: 11, text: "Every weekly scan checks them for you." },
      { from: 11.2, to: 17.4, text: "Two weeks later the rival adds a $60 Business plan. The tripwire fires and settles your call." },
      { from: 17.6, to: 23.6, text: "Over time you see how well calibrated you are, and how much you lean on the AI." },
    ],
  },
  {
    id: "proof", title: "Proof", dur: 28, keyframes: [6, 14, 25], Draw: SceneProof,
    captions: [
      { from: 0.6, to: 8.8, text: "Tested on 25 hand-labelled changes: all 13 that matter caught, every card's quote found on the page." },
      { from: 9, to: 17.8, text: "Why not one big prompt? On 4 of 16 real pricing pages the free tier refuses it, and nothing checks its quotes." },
      { from: 18, to: 27.6, text: "Free models only. When they're busy, Vigie waits, then uses the AI built into Chrome, then plain rules. It never goes dark." },
    ],
  },
  {
    id: "close", title: "Try it", dur: 14, keyframes: [4, 10], Draw: SceneClose,
    captions: [
      { from: 0.8, to: 6.6, text: "Vigie does the reading. You make the calls." },
      { from: 6.8, to: 13.6, text: "Try the demo: no sign-up, no key." },
    ],
  },
];

export const TOTAL = SCENES.reduce((s, x) => s + x.dur, 0);
/** When each scene starts, in seconds from the beginning of the film. */
export const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((s, x) => s + x.dur, 0));

/** Which scene is on screen at global time t, and the time inside it. */
export function locate(t: number): { i: number; local: number; start: number } {
  let start = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (t < start + SCENES[i].dur || i === SCENES.length - 1) return { i, local: Math.min(t - start, SCENES[i].dur), start };
    start += SCENES[i].dur;
  }
  return { i: 0, local: 0, start: 0 };
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
