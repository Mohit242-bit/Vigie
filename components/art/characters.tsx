import { C, STROKE, blink as blinking } from "./kit";

/**
 * The lookout: a round little gull in a sailor's neckerchief, with a brass telescope. Drawn facing right, origin at the centre of
 * the body. `scope` is the telescope's angle in degrees (0 = level, negative = up); `scopeOut` 0..1 slides it from tucked to raised.
 */
export function Gull({ t, scope = -8, scopeOut = 1, wing = 0, look = 0, mood = "alert", flip = false, legs = false }: {
  t: number; scope?: number; scopeOut?: number; wing?: number; look?: number; mood?: "alert" | "happy" | "worried"; flip?: boolean; legs?: boolean;
}) {
  const shut = blinking(t, 3.3, 0.7);
  const raised = scopeOut > 0.02;
  return (
    <g transform={flip ? "scale(-1 1)" : undefined}>
      {legs && (
        <g stroke={C.ink} strokeWidth={STROKE} strokeLinecap="round" fill={C.beak}>
          <path d="M-14 34 L-16 64 M10 34 L12 64" fill="none" />
          <path d="M-30 66 L-4 66 L-16 58 Z M-2 66 L26 66 L12 58 Z" strokeLinejoin="round" />
        </g>
      )}
      {/* outline pass: body and head merged into one silhouette */}
      <g fill={C.ink}>
        <path d="M-40 6 L-78 -6 L-68 26 Z" stroke={C.ink} strokeWidth={STROKE * 2} strokeLinejoin="round" />
        <ellipse cx={0} cy={4} rx={44 + STROKE} ry={40 + STROKE} />
        <circle cx={16} cy={-44} r={31 + STROKE} />
      </g>
      <path d="M-40 6 L-78 -6 L-68 26 Z" fill={C.gullGrey} />
      <path d="M-74 -4 L-66 22 L-60 12 Z" fill={C.ink} opacity={0.85} />
      <ellipse cx={0} cy={4} rx={44} ry={40} fill={C.white} />
      <circle cx={16} cy={-44} r={31} fill={C.white} />
      {/* neckerchief */}
      <path d="M-6 -16 Q16 -8 40 -18 L22 4 Z" fill={C.cap} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      {/* folded wing (raises with `wing`) */}
      <g transform={`translate(-6 2) rotate(${-wing * 35})`}>
        <path d="M-26 -10 C-6 -24 22 -10 26 12 C6 26 -22 22 -34 8 Z" fill={C.gullGrey} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        <path d="M-34 8 C-30 18 -20 22 -12 22 L-22 12 Z" fill={C.ink} />
      </g>
      {/* face */}
      {shut ? (
        <path d="M24 -50 Q31 -45 38 -50" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      ) : (
        <g transform={`translate(${look * 3} 0)`}>
          <circle cx={31} cy={-50} r={6.5} fill={C.ink} />
          <circle cx={33.5} cy={-52.5} r={2.2} fill={C.white} />
        </g>
      )}
      {mood === "worried" && <path d="M22 -66 L40 -62" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />}
      {mood === "happy" && <path d="M22 -64 Q30 -70 40 -64" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />}
      {mood === "alert" && <path d="M23 -63 Q31 -67 40 -61" fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />}
      <path d="M43 -44 L74 -37 L43 -29 Z" fill={C.beak} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={60} cy={-35} r={2.6} fill={C.coral} />
      <circle cx={10} cy={-34} r={5} fill={C.cheek} opacity={0.35} />
      {/* telescope, held up to the eye */}
      {raised && (
        <g transform={`translate(${30 + (1 - scopeOut) * -26} ${-52 + (1 - scopeOut) * 46}) rotate(${scope * scopeOut + (1 - scopeOut) * 40})`} opacity={Math.min(1, scopeOut * 3)}>
          <Telescope />
          <path d="M18 2 C20 16 6 22 -4 16 C2 12 8 8 10 2 Z" fill={C.gullGrey} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

/** A brass spyglass with its eyepiece at the origin, pointing along +x. */
export function Telescope({ len = 1 }: { len?: number }) {
  return (
    <g stroke={C.ink} strokeWidth={4} strokeLinejoin="round">
      <rect x={-2} y={-6} width={24} height={12} rx={3} fill={C.brass} />
      <rect x={20} y={-8.5} width={28 * len} height={17} rx={3} fill={C.brassLight} />
      <rect x={20 + 28 * len} y={-11} width={34 * len} height={22} rx={3} fill={C.brass} />
      <rect x={16 + 62 * len} y={-13} width={10} height={26} rx={3} fill={C.ink} />
    </g>
  );
}

export type Pose = "idle" | "wave" | "think" | "hold" | "point" | "cheer" | "slump";

/**
 * The captain: the founder at the helm. Front view, origin between the feet, about 300 units tall. Gender-neutral on purpose.
 * `look` shifts the eyes (-1 left … 1 right); `legs=false` for desk scenes.
 */
export function Captain({ t, pose = "idle", mood = "calm", look = 0, legs = true, cap = true, sway = 0 }: {
  t: number; pose?: Pose; mood?: "calm" | "happy" | "surprised" | "worried" | "focused" | "tired"; look?: number; legs?: boolean; cap?: boolean; sway?: number;
}) {
  const shut = blinking(t, 4.1, 1.9);
  const limb = (d: string, colour: string, w = 26) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={C.ink} strokeWidth={w + STROKE * 2} />
      <path d={d} stroke={colour} strokeWidth={w} />
    </g>
  );
  const hand = (x: number, y: number) => <circle cx={x} cy={y} r={15} fill={C.skin} stroke={C.ink} strokeWidth={STROKE} />;
  const arms: Record<Pose, { l: string; r: string; lh: [number, number]; rh: [number, number] }> = {
    idle: { l: "M-52 -178 Q-74 -130 -68 -92", r: "M52 -178 Q74 -130 68 -92", lh: [-68, -88], rh: [68, -88] },
    wave: { l: "M-52 -178 Q-74 -130 -68 -92", r: `M52 -178 Q96 -200 ${100 + Math.sin(t * 9) * 10} -250`, lh: [-68, -88], rh: [102 + Math.sin(t * 9) * 10, -258] },
    think: { l: "M-52 -178 Q-74 -130 -60 -110 Q-20 -112 8 -120", r: "M52 -178 Q66 -150 40 -140 Q18 -160 22 -190", lh: [10, -120], rh: [20, -196] },
    hold: { l: "M-52 -178 Q-76 -140 -46 -126", r: "M52 -178 Q76 -140 46 -126", lh: [-44, -124], rh: [44, -124] },
    point: { l: "M-52 -178 Q-74 -130 -68 -92", r: "M52 -178 Q110 -180 150 -196", lh: [-68, -88], rh: [158, -198] },
    cheer: { l: "M-52 -178 Q-96 -210 -104 -262", r: "M52 -178 Q96 -210 104 -262", lh: [-106, -270], rh: [106, -270] },
    slump: { l: "M-52 -170 Q-70 -120 -54 -84", r: "M52 -170 Q70 -120 54 -84", lh: [-52, -80], rh: [52, -80] },
  };
  const a = arms[pose];
  const headY = pose === "slump" ? -232 : -246;
  const eye = (x: number) => shut ? <path d={`M${x - 7} ${headY + 2} Q${x} ${headY + 7} ${x + 7} ${headY + 2}`} fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
    : mood === "surprised" ? <ellipse cx={x + look * 4} cy={headY} rx={7} ry={9} fill={C.ink} />
    : mood === "tired" ? <path d={`M${x - 8} ${headY + 1} L${x + 8} ${headY + 1}`} stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
    : <><ellipse cx={x + look * 4} cy={headY} rx={6} ry={7.5} fill={C.ink} /><circle cx={x + look * 4 + 2} cy={headY - 3} r={2} fill={C.white} /></>;
  const mouth = { calm: `M-12 ${headY + 24} Q0 ${headY + 32} 12 ${headY + 24}`, happy: `M-16 ${headY + 20} Q0 ${headY + 40} 16 ${headY + 20} Z`, surprised: "", worried: `M-12 ${headY + 30} Q0 ${headY + 22} 12 ${headY + 30}`, focused: `M-10 ${headY + 26} L10 ${headY + 26}`, tired: `M-12 ${headY + 30} Q0 ${headY + 25} 12 ${headY + 30}` }[mood];
  const brows = { calm: [-4, 0], happy: [-6, 0], surprised: [-10, 0], worried: [-6, 1], focused: [-4, -1], tired: [-2, 1] }[mood];
  return (
    <g transform={sway ? `rotate(${sway})` : undefined}>
      {legs && (
        <g>
          {limb("M-22 -80 L-24 -10", C.coat, 30)}
          {limb("M22 -80 L24 -10", C.coat, 30)}
          <path d="M-50 0 Q-50 -18 -28 -18 L-8 -18 L-8 0 Z M50 0 Q50 -18 28 -18 L8 -18 L8 0 Z" fill={C.ink} />
        </g>
      )}
      {/* coat */}
      <path d={`M-58 -186 Q-62 -110 -56 -70 Q0 -56 56 -70 Q62 -110 58 -186 Q0 -${pose === "slump" ? 196 : 206} -58 -186 Z`} fill={C.coat} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
      <path d="M-16 -194 L0 -150 L16 -194" fill={C.white} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      <path d="M0 -150 L0 -70" stroke={C.ink} strokeWidth={3} />
      <circle cx={-14} cy={-130} r={5} fill={C.brass} stroke={C.ink} strokeWidth={2.5} />
      <circle cx={-14} cy={-100} r={5} fill={C.brass} stroke={C.ink} strokeWidth={2.5} />
      <circle cx={14} cy={-130} r={5} fill={C.brass} stroke={C.ink} strokeWidth={2.5} />
      <circle cx={14} cy={-100} r={5} fill={C.brass} stroke={C.ink} strokeWidth={2.5} />
      {limb(a.l, C.coat)}
      {limb(a.r, C.coat)}
      {hand(...a.lh)}
      {hand(...a.rh)}
      {/* head */}
      <circle cx={-46} cy={headY + 4} r={11} fill={C.skin} stroke={C.ink} strokeWidth={4} />
      <circle cx={46} cy={headY + 4} r={11} fill={C.skin} stroke={C.ink} strokeWidth={4} />
      <circle cx={0} cy={headY} r={47} fill={C.skin} stroke={C.ink} strokeWidth={STROKE} />
      <path d={`M-44 ${headY - 14} Q-40 ${headY - 46} 0 ${headY - 48} Q40 ${headY - 46} 44 ${headY - 14} Q30 ${headY - 30} 0 ${headY - 30} Q-30 ${headY - 30} -44 ${headY - 14} Z`} fill="#3a2a22" />
      <circle cx={-26} cy={headY + 18} r={8} fill={C.cheek} opacity={0.45} />
      <circle cx={26} cy={headY + 18} r={8} fill={C.cheek} opacity={0.45} />
      {eye(-16)}{eye(16)}
      <path d={`M-26 ${headY - 16 + brows[0]} L-8 ${headY - 16 + brows[0] - brows[1] * 4} M26 ${headY - 16 + brows[0]} L8 ${headY - 16 + brows[0] - brows[1] * 4}`} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
      {mood === "surprised" ? <ellipse cx={0} cy={headY + 28} rx={8} ry={10} fill={C.ink} /> : <path d={mouth} fill={mood === "happy" ? C.ink : "none"} stroke={C.ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />}
      {cap && (
        <g>
          <path d={`M-52 ${headY - 26} Q-60 ${headY - 70} 0 ${headY - 76} Q60 ${headY - 70} 52 ${headY - 26} Z`} fill={C.white} stroke={C.ink} strokeWidth={STROKE} strokeLinejoin="round" />
          <rect x={-50} y={headY - 38} width={100} height={18} rx={5} fill={C.cap} stroke={C.ink} strokeWidth={4} />
          <path d={`M-46 ${headY - 22} Q0 ${headY - 6} 46 ${headY - 22} Q0 ${headY - 14} -46 ${headY - 22} Z`} fill={C.ink} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
          <circle cx={0} cy={headY - 48} r={9} fill={C.brass} stroke={C.ink} strokeWidth={3} />
        </g>
      )}
    </g>
  );
}
