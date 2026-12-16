import { C, STROKE, osc, seeded, wavePath } from "./kit";

/** Warm dawn sky with a soft sun. `w`/`h` let the website hero use a wider canvas than the 1920×1080 film. */
export function Sky({ t, w = 1920, h = 1080, sunX = 1450, sunY = 330, id = "sky", night = 0 }: { t: number; w?: number; h?: number; sunX?: number; sunY?: number; id?: string; night?: number }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? "#2b3a5c" : C.skyTop} />
          <stop offset="0.55" stopColor={night ? "#55638a" : C.skyMid} />
          <stop offset="1" stopColor={night ? "#c9a98a" : C.skyLow} />
        </linearGradient>
        <radialGradient id={`${id}-sun`}>
          <stop offset="0" stopColor={C.sunGlow} stopOpacity="0.9" />
          <stop offset="1" stopColor={C.sunGlow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x={-50} y={-50} width={w + 100} height={h + 100} fill={`url(#${id}-g)`} />
      <circle cx={sunX} cy={sunY} r={260 + osc(t, 6, 8)} fill={`url(#${id}-sun)`} />
      <circle cx={sunX} cy={sunY} r={92} fill={C.sun} stroke={C.ink} strokeWidth={STROKE} />
    </g>
  );
}

/** A fluffy cartoon cloud centred on (0,0). */
function Cloud({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <path d="M-120 20 C-150 20 -150 -20 -115 -22 C-110 -60 -50 -62 -40 -35 C-25 -80 50 -80 55 -32 C90 -50 130 -20 110 10 C135 20 120 40 95 40 L-100 40 C-130 40 -140 25 -120 20 Z"
        fill={C.cloud} stroke={C.ink} strokeWidth={STROKE / s} strokeLinejoin="round" />
    </g>
  );
}

type CloudSpot = { x: number; y: number; s: number };
const SKY_CLOUDS: CloudSpot[] = [{ x: 200, y: 170, s: 0.9 }, { x: 820, y: 110, s: 0.65 }, { x: 1250, y: 220, s: 0.55 }, { x: 1700, y: 140, s: 0.8 }];

/** Drifting clouds. `layout` places them for a scene whose title must stay clear (x is the centre plus 300, as they wrap). */
export function Clouds({ t, w = 1920, speed = 9, layout = SKY_CLOUDS }: { t: number; w?: number; speed?: number; layout?: CloudSpot[] }) {
  const span = w + 600;
  const clouds = layout;
  return (
    <g>
      {clouds.map((c, i) => {
        const x = ((c.x + t * speed * (1 + i * 0.15)) % span) - 300;
        return <g key={i} transform={`translate(${x.toFixed(1)} ${c.y})`}><Cloud s={c.s} /></g>;
      })}
    </g>
  );
}

/** Distant birds: little "v" strokes that flap. */
export function Birds({ t, x = 400, y = 300, n = 3 }: { t: number; x?: number; y?: number; n?: number }) {
  return (
    <g fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
      {Array.from({ length: n }, (_, i) => {
        const bx = x + i * 46 + osc(t, 7, 30, i), by = y + (i % 2) * 22 + osc(t, 3, 8, i * 2);
        const f = 6 + osc(t, 0.6, 6, i);
        return <path key={i} d={`M${bx - 14} ${by - f} Q${bx - 6} ${by - 2} ${bx} ${by + 2} Q${bx + 6} ${by - 2} ${bx + 14} ${by - f}`} />;
      })}
    </g>
  );
}

/** The three layers of sea, back to front. Returns the layer specs too, so boats can float on the right one. */
export const SEA = {
  back: { y: 600, amp: 6, len: 380, speed: 0.9, phase: 0 },
  mid: { y: 650, amp: 10, len: 520, speed: 1.2, phase: 1.7 },
  front: { y: 760, amp: 14, len: 640, speed: 1.5, phase: 3.1 },
};

export function SeaBack({ t, w = 1920, h = 1080, horizon = SEA.back.y }: { t: number; w?: number; h?: number; horizon?: number }) {
  return (
    <g>
      <path d={wavePath(t, { x1: w + 40, ...SEA.back, y: horizon, bottom: h + 100 })} fill={C.seaLight} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      <path d={wavePath(t, { x1: w + 40, ...SEA.mid, y: horizon + 50, bottom: h + 100 })} fill={C.sea} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
    </g>
  );
}

export function SeaFront({ t, w = 1920, h = 1080, y = SEA.front.y }: { t: number; w?: number; h?: number; y?: number }) {
  const r = seeded(7);
  const foam = Array.from({ length: 9 }, () => ({ x: r() * w, y: y + 60 + r() * (h - y - 60), l: 30 + r() * 50, p: r() * 6 }));
  return (
    <g>
      <path d={wavePath(t, { x1: w + 40, ...SEA.front, y, bottom: h + 100 })} fill={C.seaDeep} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      <g stroke={C.foam} strokeWidth={4} strokeLinecap="round" opacity={0.55}>
        {foam.map((f, i) => {
          const dx = osc(t, 5, 18, f.p);
          return <line key={i} x1={f.x + dx} y1={f.y} x2={f.x + f.l + dx} y2={f.y} />;
        })}
      </g>
    </g>
  );
}
