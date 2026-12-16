import type { ReactNode } from "react";
import { C, STROKE, osc } from "./kit";
import { Telescope } from "./characters";

export const SANS: React.CSSProperties = { fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif" };
export const SERIF: React.CSSProperties = { fontFamily: "var(--font-fraunces), Georgia, serif", fontVariationSettings: '"SOFT" 50' };
export const HAND: React.CSSProperties = { fontFamily: "var(--font-caveat), 'Comic Sans MS', cursive" };

/** Vigie's ship, facing right, origin at the waterline. `nest` is drawn inside the crow's nest, `helm` at the wheel. */
export function Ship({ t, nest, helm, sail = C.sail, sailShade = C.sailShade, flag = C.brass, name = "VIGIE" }: { t: number; nest?: ReactNode; helm?: ReactNode; sail?: string; sailShade?: string; flag?: string; name?: string }) {
  const flagWave = (x: number) => Math.sin(t * 5 - x / 22) * (4 + x / 18);
  const flagTop = Array.from({ length: 9 }, (_, i) => i * 12).map((x) => `${-8 + x} ${-566 + flagWave(x)}`).join(" L");
  const flagBot = Array.from({ length: 9 }, (_, i) => 96 - i * 12).map((x) => `${-8 + x} ${-566 + 34 - x * 0.3 + flagWave(x)}`).join(" L");
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* mast and rigging */}
      <path d="M-8 -540 L420 -96 M-30 -540 L-292 -70" stroke={C.ink} strokeWidth={3} fill="none" />
      <rect x={-31} y={-560} width={24} height={530} rx={6} fill={C.woodDark} stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M-8 -566 L${flagTop} L${flagBot} Z`} fill={flag} stroke={C.ink} strokeWidth={4} />
      {/* jib */}
      <path d="M-4 -392 Q170 -230 404 -104 L210 -70 Q120 -200 -4 -392 Z" fill={sail} stroke={C.ink} strokeWidth={STROKE} />
      {/* main sail on its yard */}
      <path d="M-222 -414 L182 -414 Q248 -282 172 -146 L-196 -146 Q-262 -282 -222 -414 Z" fill={sail} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-232 -326 Q-20 -300 214 -326 M-226 -236 Q-20 -210 210 -236" stroke={sailShade} strokeWidth={6} fill="none" />
      <rect x={-246} y={-428} width={452} height={16} rx={8} fill={C.wood} stroke={C.ink} strokeWidth={STROKE} />
      <rect x={-216} y={-156} width={404} height={14} rx={7} fill={C.wood} stroke={C.ink} strokeWidth={4} />
      {/* crow's nest: back, lookout, front */}
      <path d="M-84 -508 L46 -508 L40 -490 L-78 -490 Z" fill={C.woodDark} stroke={C.ink} strokeWidth={STROKE} />
      <g transform="translate(-14 -522) scale(0.8)">{nest}</g>
      <path d="M-82 -494 L44 -494 L34 -440 Q-19 -428 -72 -440 Z" fill={C.wood} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-78 -476 L40 -476 M-75 -458 L37 -458" stroke={C.woodDark} strokeWidth={4} />
      {/* bowsprit */}
      <path d="M270 -52 L436 -100" stroke={C.ink} strokeWidth={16} />
      <path d="M270 -52 L436 -100" stroke={C.woodDark} strokeWidth={8} />
      {/* quarterdeck, helm */}
      <rect x={-300} y={-92} width={160} height={56} rx={6} fill={C.woodLight} stroke={C.ink} strokeWidth={STROKE} />
      <g transform="translate(-206 -92)">{helm}</g>
      <g transform={`translate(-150 -104) rotate(${osc(t, 6, 14)})`}>
        <circle r={36} fill="none" stroke={C.ink} strokeWidth={14} />
        <circle r={36} fill="none" stroke={C.woodDark} strokeWidth={7} />
        {Array.from({ length: 8 }, (_, i) => <line key={i} x1={0} y1={0} x2={Math.cos((i * Math.PI) / 4) * 48} y2={Math.sin((i * Math.PI) / 4) * 48} stroke={C.woodDark} strokeWidth={6} />)}
        <circle r={9} fill={C.brass} stroke={C.ink} strokeWidth={3} />
      </g>
      <path d="M-140 -60 L284 -60" stroke={C.ink} strokeWidth={4} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={-130 + i * 36} y1={-60} x2={-130 + i * 36} y2={-40} stroke={C.ink} strokeWidth={4} />)}
      {/* hull */}
      <path d="M-306 -40 L306 -40 Q292 22 226 58 L-236 58 Q-296 24 -306 -40 Z" fill={C.wood} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-302 -22 L300 -22 L296 -8 L-298 -8 Z" fill={C.woodDark} />
      {[-150, -50, 50].map((x) => (
        <g key={x}><circle cx={x} cy={18} r={14} fill={C.brassLight} stroke={C.ink} strokeWidth={4} /><circle cx={x} cy={18} r={7} fill={C.seaDeep} /></g>
      ))}
      <text x={190} y={28} textAnchor="middle" fill={C.brassLight} fontSize={30} fontWeight={700} letterSpacing={4} style={SERIF}>{name}</text>
    </g>
  );
}

/** A rival's ship: smaller, coral sails, with a price tag hanging from the yard. */
export function RivalShip({ t, tag, flip = false }: { t: number; tag?: string; flip?: boolean }) {
  return (
    <g transform={flip ? "scale(-1 1)" : undefined} strokeLinejoin="round" strokeLinecap="round">
      <rect x={-12} y={-300} width={16} height={270} rx={5} fill={C.woodDark} stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M4 -300 L60 ${-288 + Math.sin(t * 5) * 4} L4 -276 Z`} fill={C.coral} stroke={C.ink} strokeWidth={4} />
      <path d="M-120 -250 L110 -250 Q150 -170 100 -96 L-104 -96 Q-150 -170 -120 -250 Z" fill={C.coral} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-128 -190 Q0 -176 128 -190" stroke={C.coralDark} strokeWidth={5} fill="none" />
      <rect x={-134} y={-262} width={260} height={13} rx={6} fill={C.woodDark} stroke={C.ink} strokeWidth={4} />
      <path d="M-180 -30 L180 -30 Q170 16 126 36 L-130 36 Q-172 16 -180 -30 Z" fill={C.inkSoft} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-176 -16 L176 -16" stroke={C.coral} strokeWidth={6} />
      {tag && (
        <g transform={`translate(${flip ? -40 : 40} -180) rotate(${osc(t, 1.6, 6) + (flip ? 0 : 0)})`}>
          <g transform={flip ? "scale(-1 1)" : undefined}>
            <path d="M0 -70 L0 -40" stroke={C.ink} strokeWidth={3} />
            <path d="M-56 -40 L40 -40 L64 -6 L40 28 L-56 28 Z" fill={C.paper} stroke={C.ink} strokeWidth={4} />
            <circle cx={36} cy={-6} r={6} fill={C.ink} />
            <text x={-12} y={4} textAnchor="middle" fontSize={34} fontWeight={800} fill={C.coralDark} style={SANS}>{tag}</text>
          </g>
        </g>
      )}
    </g>
  );
}

/** An island with a festival tent and a flag: events and hackathons worth the founder's hours. */
export function Island({ t }: { t: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-210 10 Q-150 -70 -20 -78 Q130 -86 210 10 Z" fill="#e9cf98" stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M-120 -50 Q-112 -170 -84 -236`} stroke={C.ink} strokeWidth={22} fill="none" />
      <path d={`M-120 -50 Q-112 -170 -84 -236`} stroke={C.woodDark} strokeWidth={12} fill="none" />
      <g transform={`translate(-84 -236) rotate(${osc(t, 3, 4)})`}>
        {[-150, -100, -40, 20, 70].map((a, i) => (
          <path key={i} d="M0 0 Q40 -30 96 6 Q50 -4 0 0 Z" transform={`rotate(${a})`} fill={C.kelp} stroke={C.ink} strokeWidth={4} />
        ))}
      </g>
      <path d="M-10 -78 L60 -170 L130 -78 Z" fill={C.paper} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M60 -170 L60 -78 M28 -78 L60 -130 L92 -78" stroke={C.coral} strokeWidth={6} fill="none" />
      <path d="M60 -170 L60 -230" stroke={C.ink} strokeWidth={5} />
      <path d={`M60 -230 L${112 + Math.sin(t * 4) * 4} ${-218 + Math.sin(t * 4.5) * 4} L60 -204 Z`} fill={C.brass} stroke={C.ink} strokeWidth={4} />
      <path d="M-6 -86 Q60 -112 126 -86" stroke={C.ink} strokeWidth={3} fill="none" />
      {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${6 + i * 26} ${-92 - Math.sin((i / 4) * Math.PI) * 14} l8 14 l8 -14 Z`} fill={[C.coral, C.brass, C.harbor, C.kelp, C.coral][i]} stroke={C.ink} strokeWidth={2} />)}
    </g>
  );
}

/** A small person for crowds: round head, coloured body. */
export function Person({ t, colour, wave = false, phase = 0, s = 1 }: { t: number; colour: string; wave?: boolean; phase?: number; s?: number }) {
  const arm = wave ? `M14 -70 Q34 -96 ${38 + Math.sin(t * 8 + phase) * 8} -118` : "M14 -70 Q26 -50 24 -34";
  return (
    <g transform={`scale(${s})`} strokeLinecap="round" strokeLinejoin="round">
      <path d={arm} stroke={C.ink} strokeWidth={16} fill="none" />
      <path d={arm} stroke={colour} strokeWidth={8} fill="none" />
      <path d="M-22 0 Q-26 -60 -16 -78 Q0 -88 16 -78 Q26 -60 22 0 Z" fill={colour} stroke={C.ink} strokeWidth={STROKE} />
      <circle cx={0} cy={-104} r={22} fill={C.skin} stroke={C.ink} strokeWidth={STROKE} />
      <circle cx={-7} cy={-106} r={3.2} fill={C.ink} /><circle cx={7} cy={-106} r={3.2} fill={C.ink} />
      <path d="M-6 -96 Q0 -91 6 -96" fill="none" stroke={C.ink} strokeWidth={3} />
    </g>
  );
}

/** A pier with people waving and a "hiring" sign: companies that might become customers. */
export function Pier({ t }: { t: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {[-170, -60, 50, 160].map((x) => <rect key={x} x={x - 10} y={-20} width={20} height={90} fill={C.woodDark} stroke={C.ink} strokeWidth={4} />)}
      <rect x={-200} y={-34} width={400} height={26} rx={4} fill={C.woodLight} stroke={C.ink} strokeWidth={STROKE} />
      <g transform="translate(-130 -34)"><Person t={t} colour={C.harbor} wave phase={0} s={0.9} /></g>
      <g transform="translate(-50 -34)"><Person t={t} colour={C.kelp} s={0.95} /></g>
      <g transform="translate(30 -34)"><Person t={t} colour={C.coral} wave phase={1.5} s={0.88} /></g>
      <path d="M130 -34 L130 -150" stroke={C.ink} strokeWidth={8} />
      <rect x={70} y={-196} width={130} height={54} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={STROKE} />
      <text x={135} y={-160} textAnchor="middle" fontSize={26} fontWeight={800} fill={C.harborDark} style={SANS}>HIRING</text>
    </g>
  );
}

/** A browser window, the founder's weekly enemy. */
export function BrowserWindow({ w = 300, h = 200, title, accent = C.harbor, lines = 4, highlight }: { w?: number; h?: number; title: string; accent?: string; lines?: number; highlight?: string }) {
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} rx={12} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M0 12 Q0 0 12 0 L${w - 12} 0 Q${w} 0 ${w} 12 L${w} 40 L0 40 Z`} fill={accent} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      {[22, 42, 62].map((x) => <circle key={x} cx={x} cy={20} r={6} fill={C.paper} stroke={C.ink} strokeWidth={2.5} />)}
      <text x={84} y={27} fontSize={19} fontWeight={700} fill={C.white} style={SANS}>{title}</text>
      {Array.from({ length: lines }, (_, i) => <rect key={i} x={22} y={62 + i * 30} width={(w - 44) * (i % 3 === 2 ? 0.55 : i % 2 ? 0.8 : 0.95)} height={12} rx={6} fill={C.greyLight} />)}
      {highlight && <text x={22} y={h - 22} fontSize={24} fontWeight={800} fill={C.coralDark} style={SANS}>{highlight}</text>}
    </g>
  );
}

export function Clock({ t, speed = 1, r = 70 }: { t: number; speed?: number; r?: number }) {
  const m = t * speed * 360, hAngle = m / 12;
  return (
    <g>
      <circle r={r} fill={C.paper} stroke={C.ink} strokeWidth={STROKE + 1} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={-r + 10} x2={0} y2={-r + (i % 3 ? 16 : 22)} stroke={C.ink} strokeWidth={i % 3 ? 3 : 5} transform={`rotate(${i * 30})`} strokeLinecap="round" />)}
      <line x1={0} y1={0} x2={0} y2={-r * 0.5} stroke={C.ink} strokeWidth={7} strokeLinecap="round" transform={`rotate(${hAngle})`} />
      <line x1={0} y1={0} x2={0} y2={-r * 0.78} stroke={C.coralDark} strokeWidth={4.5} strokeLinecap="round" transform={`rotate(${m})`} />
      <circle r={6} fill={C.ink} />
    </g>
  );
}

/** A tear-off calendar; `page` is the number shown, `flip` 0..1 animates the top page tearing away. */
export function Calendar({ label = "MON", page, flip = 0 }: { label?: string; page: string; flip?: number }) {
  return (
    <g strokeLinejoin="round">
      <rect x={-80} y={-90} width={160} height={180} rx={14} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-80 -76 Q-80 -90 -66 -90 L66 -90 Q80 -90 80 -76 L80 -40 L-80 -40 Z" fill={C.coral} stroke={C.ink} strokeWidth={STROKE} />
      <text y={-54} textAnchor="middle" fontSize={28} fontWeight={800} fill={C.white} letterSpacing={3} style={SANS}>{label}</text>
      <text y={52} textAnchor="middle" fontSize={84} fontWeight={700} fill={C.ink} style={SERIF}>{page}</text>
      {flip > 0 && flip < 1 && (
        <g transform={`translate(0 ${-40 + flip * 260}) rotate(${flip * 40})`} opacity={1 - flip}>
          <rect x={-80} y={0} width={160} height={130} rx={10} fill={C.paper} stroke={C.ink} strokeWidth={4} />
        </g>
      )}
    </g>
  );
}

export function Desk({ w = 900 }: { w?: number }) {
  return (
    <g strokeLinejoin="round">
      <rect x={-w / 2 + 40} y={20} width={30} height={260} fill={C.woodDark} stroke={C.ink} strokeWidth={STROKE} />
      <rect x={w / 2 - 70} y={20} width={30} height={260} fill={C.woodDark} stroke={C.ink} strokeWidth={STROKE} />
      <rect x={-w / 2} y={-10} width={w} height={40} rx={10} fill={C.wood} stroke={C.ink} strokeWidth={STROKE} />
    </g>
  );
}

export function Laptop({ glow = 0 }: { glow?: number }) {
  return (
    <g strokeLinejoin="round">
      <path d="M-170 -230 L170 -230 Q182 -230 182 -218 L182 -20 L-182 -20 L-182 -218 Q-182 -230 -170 -230 Z" fill={C.inkSoft} stroke={C.ink} strokeWidth={STROKE} />
      <rect x={-162} y={-212} width={324} height={176} rx={6} fill={glow ? "#cfe6ee" : "#9fb6c6"} />
      <path d="M-230 -20 L230 -20 L250 6 L-250 6 Z" fill={C.greyLight} stroke={C.ink} strokeWidth={STROKE} />
    </g>
  );
}

export function Mug({ t }: { t: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {[0, 1].map((i) => <path key={i} d={`M${-10 + i * 18} -70 q-10 -16 0 -32 q10 -16 0 -32`} fill="none" stroke={C.inkSoft} strokeWidth={4} opacity={0.5 + osc(t, 2, 0.3, i)} />)}
      <path d="M30 -48 Q58 -48 58 -28 Q58 -8 30 -10" fill="none" stroke={C.ink} strokeWidth={STROKE + 1} />
      <path d="M-34 -58 L34 -58 L28 0 L-28 0 Z" fill={C.coral} stroke={C.ink} strokeWidth={STROKE} />
    </g>
  );
}

/** A small page card for the funnel: what kind of page changed. */
export function PageCard({ kind, tone = C.harbor, dim = false, mark }: { kind: string; tone?: string; dim?: boolean; mark?: "ok" | "no" | "same" }) {
  return (
    <g opacity={dim ? 0.55 : 1}>
      <rect x={-70} y={-48} width={140} height={96} rx={10} fill={C.white} stroke={C.ink} strokeWidth={4} />
      <path d="M-70 -38 Q-70 -48 -60 -48 L60 -48 Q70 -48 70 -38 L70 -18 L-70 -18 Z" fill={dim ? C.grey : tone} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      <text y={-27} textAnchor="middle" fontSize={17} fontWeight={800} fill={C.white} style={SANS}>{kind}</text>
      <rect x={-54} y={-4} width={108} height={9} rx={4.5} fill={C.greyLight} />
      <rect x={-54} y={14} width={78} height={9} rx={4.5} fill={C.greyLight} />
      {mark === "ok" && <g transform="translate(52 34)"><circle r={20} fill={C.green} stroke={C.ink} strokeWidth={4} /><path d="M-9 0 L-2 8 L10 -7" fill="none" stroke={C.white} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></g>}
      {mark === "no" && <g transform="translate(52 34)"><circle r={20} fill={C.red} stroke={C.ink} strokeWidth={4} /><path d="M-7 -7 L7 7 M7 -7 L-7 7" stroke={C.white} strokeWidth={5} strokeLinecap="round" /></g>}
      {mark === "same" && <g transform="translate(52 34)"><circle r={20} fill={C.grey} stroke={C.ink} strokeWidth={4} /><path d="M-8 -3 L8 -3 M-8 5 L8 5" stroke={C.white} strokeWidth={4} strokeLinecap="round" /></g>}
    </g>
  );
}

/** A brass funnel with a glass body. Origin at the centre of the rim. */
export function Funnel({ w = 560, h = 420 }: { w?: number; h?: number }) {
  return (
    <g strokeLinejoin="round">
      <path d={`M${-w / 2} 0 L${-60} ${h} L${-60} ${h + 70} L60 ${h + 70} L60 ${h} L${w / 2} 0 Z`} fill="#e7f1f3" fillOpacity={0.75} stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M${-w / 2 + 50} 20 L${-40} ${h - 10}`} stroke={C.white} strokeWidth={10} strokeLinecap="round" opacity={0.8} />
      <ellipse cx={0} cy={0} rx={w / 2} ry={34} fill={C.brassLight} stroke={C.ink} strokeWidth={STROKE} />
      <ellipse cx={0} cy={0} rx={w / 2 - 22} ry={22} fill="#d5e7ea" stroke={C.ink} strokeWidth={3} />
    </g>
  );
}

/** A hand-drawn style check mark or cross in a circle. */
export function Tick({ ok = true, r = 26 }: { ok?: boolean; r?: number }) {
  return (
    <g>
      <circle r={r} fill={ok ? C.green : C.red} stroke={C.ink} strokeWidth={4} />
      {ok ? <path d={`M${-r * 0.4} 0 L${-r * 0.1} ${r * 0.32} L${r * 0.42} ${-r * 0.3}`} fill="none" stroke={C.white} strokeWidth={r * 0.2} strokeLinecap="round" strokeLinejoin="round" />
        : <path d={`M${-r * 0.3} ${-r * 0.3} L${r * 0.3} ${r * 0.3} M${r * 0.3} ${-r * 0.3} L${-r * 0.3} ${r * 0.3}`} stroke={C.white} strokeWidth={r * 0.2} strokeLinecap="round" />}
    </g>
  );
}

/** A rubber stamp. */
export function Stamp({ text, colour = C.green, w = 260 }: { text: string; colour?: string; w?: number }) {
  return (
    <g>
      <rect x={-w / 2} y={-38} width={w} height={76} rx={12} fill="none" stroke={colour} strokeWidth={8} />
      <rect x={-w / 2 + 10} y={-28} width={w - 20} height={56} rx={8} fill="none" stroke={colour} strokeWidth={3} />
      <text y={12} textAnchor="middle" fontSize={34} fontWeight={900} letterSpacing={4} fill={colour} style={SANS}>{text}</text>
    </g>
  );
}

/** A speech bubble with its tail pointing at (tx, ty) relative to the bubble's top-left. */
export function Bubble({ w, h, tx, ty, children, fill = C.white }: { w: number; h: number; tx: number; ty: number; children?: ReactNode; fill?: string }) {
  const bx = Math.min(Math.max(tx, 40), w - 70);
  const below = ty > h;
  const tail = below ? `M${bx} ${h - 3} L${tx} ${ty} L${bx + 40} ${h - 3}` : `M${bx} 3 L${tx} ${ty} L${bx + 40} 3`;
  return (
    <g>
      <path d={tail} fill={fill} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      <rect x={0} y={0} width={w} height={h} rx={26} fill={fill} stroke={C.ink} strokeWidth={STROKE} />
      <path d={below ? `M${bx + 4} ${h - 3} L${bx + 36} ${h - 3}` : `M${bx + 4} 3 L${bx + 36} 3`} stroke={fill} strokeWidth={8} />
      {children}
    </g>
  );
}

/** A brass ship's bell; `ring` is the swing angle. */
export function Bell({ ring = 0 }: { ring?: number }) {
  return (
    <g strokeLinejoin="round">
      <path d="M-70 -120 L70 -120" stroke={C.woodDark} strokeWidth={18} strokeLinecap="round" />
      <path d="M-70 -120 L70 -120" stroke={C.ink} strokeWidth={4} fill="none" />
      <g transform={`translate(0 -112) rotate(${ring})`}>
        <path d="M0 0 L0 18" stroke={C.ink} strokeWidth={8} />
        <path d="M-40 92 Q-46 30 0 20 Q46 30 40 92 L52 104 L-52 104 Z" fill={C.brass} stroke={C.ink} strokeWidth={STROKE} />
        <path d="M-24 40 Q-26 70 -30 90" stroke={C.brassLight} strokeWidth={8} strokeLinecap="round" fill="none" />
        <circle cx={-ring * 0.5} cy={114} r={12} fill={C.brassLight} stroke={C.ink} strokeWidth={4} />
      </g>
    </g>
  );
}

/** An LED bulb; `on` 0..1. */
export function Bulb({ on = 1 }: { on?: number }) {
  return (
    <g strokeLinejoin="round">
      <circle r={150} fill={C.sunGlow} opacity={0.5 * on} />
      <path d="M-60 -10 Q-80 -110 0 -120 Q80 -110 60 -10 Q40 20 36 50 L-36 50 Q-40 20 -60 -10 Z" fill={on ? "#fff1c2" : C.white} stroke={C.ink} strokeWidth={STROKE} />
      <path d="M-14 46 L-14 0 Q0 -26 14 0 L14 46" fill="none" stroke={C.brass} strokeWidth={5} opacity={0.6 + 0.4 * on} />
      <rect x={-38} y={50} width={76} height={18} rx={5} fill={C.grey} stroke={C.ink} strokeWidth={4} />
      <rect x={-34} y={68} width={68} height={16} rx={5} fill={C.greyLight} stroke={C.ink} strokeWidth={4} />
      <path d="M-18 84 L18 84 L8 100 L-8 100 Z" fill={C.ink} />
    </g>
  );
}

/** Telescope lens view: a circle framing a small scene. */
export function Lens({ r = 160, children, id, label, colour }: { r?: number; children: ReactNode; id: string; label?: string; colour?: string }) {
  return (
    <g>
      <defs><clipPath id={id}><circle r={r} /></clipPath></defs>
      <circle r={r} fill={C.skyLow} />
      <g clipPath={`url(#${id})`}>{children}</g>
      <circle r={r} fill="none" stroke={C.ink} strokeWidth={STROKE * 2.4} />
      <circle r={r} fill="none" stroke={C.brass} strokeWidth={STROKE * 1.2} />
      {label && (
        <g transform={`translate(0 ${r + 46})`}>
          <rect x={-120} y={-30} width={240} height={52} rx={26} fill={colour ?? C.ink} stroke={C.ink} strokeWidth={4} />
          <text y={6} textAnchor="middle" fontSize={27} fontWeight={800} fill={C.white} style={SANS}>{label}</text>
        </g>
      )}
    </g>
  );
}

export { Telescope };
