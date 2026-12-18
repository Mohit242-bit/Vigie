import type { ReactNode } from "react";
import { C, STROKE, at, ease, fade, osc, pop, prog, tw } from "@/components/art/kit";
import { Captain, Gull } from "@/components/art/characters";
import { Bubble, Clock, HAND, SANS, SERIF, Stamp, Tick } from "@/components/art/props";
import { Chapter, Paper, SCENES, typed } from "./scenes";

// The pitch: the drawn first two minutes of the submission video. It re-times the film's scenes to a voice-over and adds three
// scenes the film doesn't have (what AI tools hand you today, the first look at your market, what you get). Like the film, every
// frame is a pure function of time, so /film/pitch?t=42 is exactly the frame the video shows at 0:42 of the drawn part.

const W = 1920, H = 1080;
export const IRIS = 0.45;

// ───────────────────────────── What AI tools hand you today ─────────────────────────────
function SceneVerdict({ t }: { t: number }) {
  const WX = 150, WY = 170, WW = 1060, WH = 740;
  const s = pop(t, 0.05, 0.45);
  const bubble = ease.out(prog(t, 1.45, 1.85));
  return (
    <g>
      <Paper />
      <Chapter t={t} title="What AI tools hand you today" />
      <g transform={`${at(WX + WW / 2, WY + WH / 2, s)} translate(${-WW / 2} ${-WH / 2})`}>
        <rect x={10} y={14} width={WW} height={WH} rx={28} fill={C.ink} opacity={0.12} />
        <rect width={WW} height={WH} rx={28} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
        <line x1={0} y1={74} x2={WW} y2={74} stroke={C.ink} strokeWidth={4} />
        {[C.coral, C.brass, C.kelp].map((c, i) => <circle key={c} cx={44 + i * 34} cy={38} r={11} fill={c} stroke={C.ink} strokeWidth={3} />)}
        <text x={WW / 2} y={48} textAnchor="middle" fontSize={26} fontWeight={600} fill={C.inkSoft} style={SANS}>Any AI chat</text>
        {t > 0.35 && (
          <g opacity={fade(t, 0.35)}>
            <rect x={WW - 540} y={110} width={500} height={78} rx={39} fill={C.paperDeep} />
            <text x={WW - 512} y={160} fontSize={33} fill={C.ink} style={SANS}>{typed("What is my rival up to?", t, 0.5, 30)}</text>
          </g>
        )}
        {t > 1.45 && (
          <g opacity={bubble} transform={`translate(0 ${(1 - bubble) * 24})`}>
            <rect x={40} y={224} width={WW - 120} height={470} rx={30} fill="#f2f5fa" stroke={C.greyLight} strokeWidth={3} />
            <text x={84} y={290} fontSize={25} fontWeight={800} letterSpacing={3} fill={C.coralDark} style={SANS}>VERDICT</text>
            <text x={84} y={360} fontSize={47} fontWeight={800} fill={C.ink} style={SANS}>{typed("They're moving upmarket. Act now.", t, 1.65, 34)}</text>
            {t > 2.55 && (
              <g transform={at(214, 410, pop(t, 2.55, 0.35))}>
                <rect x={-130} y={-30} width={260} height={60} rx={30} fill={C.coral} stroke={C.ink} strokeWidth={3} />
                <text y={11} textAnchor="middle" fontSize={29} fontWeight={800} fill={C.white} style={SANS}>97% confident</text>
              </g>
            )}
            {t > 3.05 && (
              <g opacity={fade(t, 3.05)}>
                <text x={84} y={510} fontSize={22} fontWeight={800} letterSpacing={2} fill={C.inkSoft} style={SANS}>THE QUOTE IT GIVES</text>
                <rect x={84} y={532} width={7} height={62} fill={C.greyLight} />
                <text x={110} y={575} fontSize={34} fontStyle="italic" fill={C.inkSoft} style={SANS}>“We’re doubling down on enterprise.”</text>
                <text x={84} y={646} fontSize={25} fill={C.grey} style={SANS}>From which page? It doesn’t say.</text>
              </g>
            )}
          </g>
        )}
        {t > 4.25 && <g transform={at(800, 655, pop(t, 4.25, 0.35), -7)}><rect x={-235} y={-46} width={470} height={92} rx={14} fill={C.white} opacity={0.85} /><Stamp text="NOBODY CHECKED" colour={C.red} w={450} /></g>}
      </g>
      {t > 4.5 && <g transform={at(1290, 560, pop(t, 4.5, 0.35), 10)}><text textAnchor="middle" fontSize={150} fontWeight={700} fill={C.red} style={HAND}>?</text></g>}
      <g transform={at(1560, 1010, 1.3)}><Captain t={t} pose={t < 2.3 ? "idle" : "think"} mood={t < 2.3 ? "calm" : t < 4.2 ? "focused" : "worried"} look={-1} /></g>
      {t > 4.7 && <g opacity={fade(t, 4.7)} transform="translate(1340 250)"><Bubble w={330} h={120} tx={190} ty={250}><text x={165} y={80} textAnchor="middle" fontSize={64} fill={C.ink} style={HAND}>Says who?</text></Bubble></g>}
    </g>
  );
}

// ───────────────────────────── Your first look ─────────────────────────────
const RIVALS = [
  { name: "Brightloom Code", ok: true, at: 5.0 },
  { name: "Quillstone Review", ok: true, at: 5.6 },
  { name: "Mossbank Review", ok: true, at: 6.2 },
  { name: "Ghostbot AI", ok: false, at: 6.9 },
];

function Spinner({ t }: { t: number }) {
  return (
    <g transform={`rotate(${(t * 360) % 360})`}>
      <circle r={20} fill="none" stroke={C.greyLight} strokeWidth={6} />
      <path d="M0 -20 A20 20 0 0 1 20 0" fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
}

function Pill({ x, y, text, fill, ink = C.ink, size = 22 }: { x: number; y: number; text: string; fill: string; ink?: string; size?: number }) {
  const w = text.length * size * 0.62 + 30;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect y={-size - 6} width={w} height={size + 20} rx={(size + 20) / 2} fill={fill} />
      <text x={w / 2} y={0} textAnchor="middle" fontSize={size} fontWeight={800} letterSpacing={1} fill={ink} style={SANS}>{text}</text>
    </g>
  );
}

function Panel({ x, t, t0, colour, label, big, sub, children }: { x: number; t: number; t0: number; colour: string; label: string; big: string; sub: [string, string]; children: ReactNode }) {
  if (t < t0) return null;
  const p = ease.out(prog(t, t0, t0 + 0.5));
  return (
    <g opacity={fade(t, t0, Infinity, 0.3)} transform={`translate(${x} ${300 + (1 - p) * 50})`}>
      <rect x={8} y={12} width={540} height={650} rx={26} fill={C.ink} opacity={0.1} />
      <rect width={540} height={650} rx={26} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
      <circle cx={46} cy={54} r={13} fill={colour} stroke={C.ink} strokeWidth={3} />
      <text x={72} y={64} fontSize={26} fontWeight={800} letterSpacing={3} fill={C.inkSoft} style={SANS}>{label}</text>
      <text x={36} y={180} fontSize={112} fontWeight={600} fill={C.ink} style={SERIF}>{big}</text>
      <text x={124} y={138} fontSize={27} fill={C.inkSoft} style={SANS}>{sub[0]}</text>
      <text x={124} y={172} fontSize={27} fill={C.inkSoft} style={SANS}>{sub[1]}</text>
      <line x1={36} y1={214} x2={504} y2={214} stroke={C.paperDeep} strokeWidth={3} />
      {children}
    </g>
  );
}

function Row({ t, t0, y, title, detail, tag }: { t: number; t0: number; y: number; title: string; detail: ReactNode; tag?: { text: string; fill: string; ink: string } }) {
  if (t < t0) return null;
  return (
    <g opacity={fade(t, t0, Infinity, 0.25)} transform={`translate(${36 + (1 - ease.out(prog(t, t0, t0 + 0.35))) * 30} ${y})`}>
      <text fontSize={31} fontWeight={700} fill={C.ink} style={SANS}>{title}</text>
      {tag && <Pill x={468 - (tag.text.length * 22 * 0.62 + 30)} y={-2} text={tag.text} fill={tag.fill} ink={tag.ink} />}
      <g transform="translate(0 44)">{detail}</g>
    </g>
  );
}

function SceneFirstLook({ t }: { t: number }) {
  const away = ease.inOut(prog(t, 8.9, 9.5));
  const site = typed("yourstartup.com", t, 0.6, 15);
  const press = t > 1.7 && t < 1.9 ? 0.94 : 1;
  const card = ease.out(prog(t, 2.0, 2.4));
  return (
    <g>
      <Paper />
      <Chapter t={t} title="Your first look" />
      {away < 1 && (
        <g opacity={1 - away} transform={`translate(0 ${70 - away * 90})`}>
          <g transform={at(960, 228, pop(t, 0.2, 0.4))}>
            <rect x={-500} y={-52} width={1000} height={104} rx={52} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
            {site ? <text x={-450} y={14} fontSize={40} fill={C.ink} style={SANS}>{site}{t < 2 && Math.floor(t * 3) % 2 === 0 ? "|" : ""}</text>
              : <text x={-450} y={14} fontSize={40} fill={C.grey} style={SANS}>Your startup’s website</text>}
            <g transform={`translate(325 0) scale(${press})`}>
              <rect x={-155} y={-38} width={310} height={76} rx={38} fill={C.brass} stroke={C.ink} strokeWidth={4} />
              <text y={11} textAnchor="middle" fontSize={30} fontWeight={800} fill={C.ink} style={SANS}>Scan my market →</text>
            </g>
          </g>
          {t > 2.0 && (
            <g opacity={card} transform={`translate(0 ${(1 - card) * -30})`}>
              <rect x={460} y={318} width={1000} height={178} rx={22} fill={C.white} stroke={C.ink} strokeWidth={4} />
              <text x={500} y={364} fontSize={22} fontWeight={800} letterSpacing={2} fill={C.inkSoft} style={SANS}>READ FROM YOUR HOMEPAGE</text>
              <text x={500} y={414} fontSize={36} fontWeight={700} fill={C.ink} style={SANS}>AI code review for small engineering teams</text>
              {[["devtools", 500], ["ai", 651], ["saas", 720]].map(([g, x]) => <Pill key={g} x={Number(x)} y={468} text={String(g)} fill={C.paperDeep} size={22} />)}
            </g>
          )}
          {t > 2.9 && <text x={460} y={572} fontSize={25} fontWeight={800} letterSpacing={2} fill={C.inkSoft} opacity={fade(t, 2.9)} style={SANS}>THE AI SUGGESTS YOUR RIVALS · VIGIE OPENS EACH SITE</text>}
          {RIVALS.map((r, i) => {
            const t0 = 3.0 + i * 0.25;
            if (t < t0) return null;
            const x = 460 + (i % 2) * 520, y = 600 + Math.floor(i / 2) * 104;
            const done = t > r.at, gone = !r.ok && t > 7.8;
            return (
              <g key={r.name} opacity={gone ? 1 - 0.6 * prog(t, 7.8, 8.3) : 1} transform={`${at(x + 240, y + 42, pop(t, t0, 0.35))} translate(-240 -42)`}>
                <rect width={480} height={84} rx={18} fill={done && !r.ok ? "#fdecea" : C.white} stroke={done && !r.ok ? C.red : C.ink} strokeWidth={4} strokeDasharray={done && !r.ok ? "14 9" : undefined} />
                <text x={28} y={54} fontSize={32} fontWeight={700} fill={C.ink} style={SANS}>{r.name}</text>
                {done && !r.ok && <line x1={24} y1={44} x2={24 + tw(t, r.at, r.at + 0.4, 0, r.name.length * 19)} y2={44} stroke={C.red} strokeWidth={5} strokeLinecap="round" />}
                <g transform={at(430, 42, done ? pop(t, r.at, 0.35) : 1)}>{done ? <Tick ok={r.ok} r={24} /> : <Spinner t={t} />}</g>
              </g>
            );
          })}
          {t > 7.0 && <g opacity={fade(t, 7.0)} transform={at(1230, 852, 1, -4)}><text textAnchor="middle" fontSize={50} fill={C.red} style={HAND}>{typed("no such site, so it’s dropped", t, 7.0, 30)}</text></g>}
          <g transform={at(1700, 790, 0.95 * pop(t, 3.2, 0.4))}><Gull t={t} legs flip scope={12} scopeOut={prog(t, 3.6, 4.4)} mood={t > 6.2 && t < 6.9 ? "happy" : t > 6.9 && t < 8 ? "worried" : "alert"} /></g>
        </g>
      )}
      {t > 9.1 && (
        <g>
          <g opacity={fade(t, 9.1)}>
            <text x={110} y={218} fontSize={66} fontWeight={600} fill={C.ink} style={SERIF}>Your market today</text>
            <text x={760} y={214} fontSize={29} fill={C.inkSoft} style={SANS}>Rivals, events and customers on one page.</text>
          </g>
          <Panel x={110} t={t} t0={10.9} colour={C.coral} label="RIVALS" big="3" sub={["moves this month,", "with what they charge"]}>
            <Row t={t} t0={11.25} y={280} tag={{ text: "PRICE", fill: "#fde3dc", ink: C.coralDark }} title="Brightloom Code" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>Pro plan: <tspan fontWeight={800} fill={C.coralDark}>$20 → $25</tspan></text>} />
            <Row t={t} t0={11.55} y={410} tag={{ text: "SHIPPED", fill: "#dcebee", ink: C.seaDeep }} title="Quillstone Review" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>New: an AI test writer</text>} />
            <Row t={t} t0={11.85} y={540} tag={{ text: "HIRING", fill: "#dfe6f3", ink: C.harbor }} title="Mossbank Review" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>4 sales roles open</text>} />
          </Panel>
          <Panel x={690} t={t} t0={12.55} colour={C.kelp} label="EVENTS" big="4" sub={["near you,", "in the next 30 days"]}>
            <g transform="translate(470 92)">
              <path d="M0 34 C-26 0 -26 -30 0 -30 C26 -30 26 0 0 34 Z" fill={C.coral} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
              <circle cy={-8} r={9} fill={C.white} stroke={C.ink} strokeWidth={3} />
            </g>
            <Row t={t} t0={12.9} y={280} tag={{ text: "PITCH", fill: "#f6e6c4", ink: "#7a5418" }} title="Founders’ pitch night" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>Thursday, 7 pm · 2 km</text>} />
            <Row t={t} t0={13.15} y={410} tag={{ text: "MEETUP", fill: "#dcefe3", ink: "#2f6b45" }} title="AI builders meetup" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>Tuesday · 5 km</text>} />
            <Row t={t} t0={13.4} y={540} tag={{ text: "ONLINE", fill: C.paperDeep, ink: C.inkSoft }} title="Hackathon weekend" detail={<text fontSize={27} fill={C.inkSoft} style={SANS}>Saturday and Sunday</text>} />
          </Panel>
          <Panel x={1270} t={t} t0={13.75} colour={C.harbor} label="CUSTOMERS" big="5" sub={["hiring now; words from", "their posts that fit you"]}>
            {[
              { name: "Nimbus Pay", why: ["GitHub", "ships weekly"] },
              { name: "Orbit Health", why: ["no QA team", "12 engineers"] },
              { name: "Fieldwise", why: ["fintech", "GitHub"] },
            ].map((c, i) => (
              <Row key={c.name} t={t} t0={14.1 + i * 0.3} y={280 + i * 130} title={c.name} detail={
                <g>{c.why.map((w, k) => <Pill key={w} x={k ? c.why[0].length * 21 * 0.62 + 42 : 0} y={6} text={w} fill="#fff0a8" ink={C.ink} size={21} />)}</g>
              } />
            ))}
          </Panel>
        </g>
      )}
    </g>
  );
}

// ───────────────────────────── What you get ─────────────────────────────
function Icon({ kind }: { kind: "lock" | "send" | "free" }) {
  return (
    <g>
      <circle r={46} fill={C.white} stroke={C.ink} strokeWidth={STROKE} />
      {kind === "lock" && (
        <g strokeLinejoin="round">
          <path d="M-14 -6 L-14 -18 Q-14 -32 0 -32 Q14 -32 14 -18 L14 -6" fill="none" stroke={C.ink} strokeWidth={6} />
          <rect x={-22} y={-8} width={44} height={34} rx={6} fill={C.brass} stroke={C.ink} strokeWidth={4} />
        </g>
      )}
      {kind === "send" && (
        <g strokeLinejoin="round">
          <path d="M-24 2 L24 -20 L10 24 L2 8 Z" fill={C.paperDeep} stroke={C.ink} strokeWidth={4} />
          <path d="M-30 -30 L30 30" stroke={C.red} strokeWidth={7} strokeLinecap="round" />
        </g>
      )}
      {kind === "free" && <text y={13} textAnchor="middle" fontSize={36} fontWeight={800} fill={C.green} style={SANS}>€0</text>}
    </g>
  );
}

function SceneResult({ t }: { t: number }) {
  const rows = [
    { kind: "lock" as const, t0: 0.5, title: "Your data stays in your browser", sub: "No account, no sign-up." },
    { kind: "send" as const, t0: 2.4, title: "Nothing is ever sent for you", sub: "No emails, posts or applications in your name." },
    { kind: "free" as const, t0: 3.3, title: "Free models, open source", sub: "MIT licence. No paid AI anywhere." },
  ];
  const strike = prog(t, 4.85, 5.3);
  return (
    <g>
      <Paper />
      <Chapter t={t} title="What you get" />
      {rows.map((r, i) => t > r.t0 && (
        <g key={r.kind} opacity={fade(t, r.t0, Infinity, 0.3)} transform={`translate(${170 + (1 - ease.out(prog(t, r.t0, r.t0 + 0.4))) * -40} ${300 + i * 150})`}>
          <g transform={at(0, 0, pop(t, r.t0, 0.4))}><Icon kind={r.kind} /></g>
          <text x={80} y={-2} fontSize={44} fontWeight={800} fill={C.ink} style={SANS}>{r.title}</text>
          <text x={80} y={40} fontSize={27} fill={C.inkSoft} style={SANS}>{r.sub}</text>
        </g>
      ))}
      <g transform={at(1470, 250, pop(t, 0.6, 0.4))}><Clock t={t < 5 ? t * 0.6 : 3 + (t - 5) * 0.05} r={96} /></g>
      {t > 4.0 && (
        <g opacity={fade(t, 4.0)} transform="translate(1470 500)">
          <text textAnchor="middle" fontSize={70} fontWeight={600} fill={C.coralDark} style={SERIF}>≈ 2.5 h of tabs</text>
          {strike > 0 && <line x1={-250} y1={-22} x2={-250 + 500 * strike} y2={-22} stroke={C.ink} strokeWidth={8} strokeLinecap="round" />}
        </g>
      )}
      {t > 5.0 && <path d="M1470 548 L1470 612 M1444 586 L1470 614 L1496 586" fill="none" stroke={C.ink} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={fade(t, 5.0)} />}
      {t > 5.15 && (
        <g transform={at(1470, 714, pop(t, 5.15, 0.45))}>
          <text textAnchor="middle" fontSize={74} fontWeight={700} fill={C.green} style={SERIF}>≈ 20 min of decisions</text>
          <text y={56} textAnchor="middle" fontSize={25} fill={C.inkSoft} style={SANS}>a week, by our estimate (docs/TIME_SAVED.md)</text>
        </g>
      )}
      <g transform={at(830, 1050, 0.9)}><Captain t={t} pose={t > 5.3 ? "cheer" : "idle"} mood={t > 5.3 ? "happy" : "calm"} look={1} /></g>
      {t > 5.3 && <g transform={at(1040, 960, 0.85 * pop(t, 5.3, 0.4))}><Gull t={t} legs scopeOut={0} wing={Math.abs(osc(t, 0.5, 0.6))} mood="happy" /></g>}
    </g>
  );
}

// ───────────────────────────── The timeline ─────────────────────────────
type Seg = { id: string; dur: number; Draw: (p: { t: number }) => ReactNode; map: [number, number][] };
const film = (id: string) => SCENES.find((s) => s.id === id)!.Draw;
const same = (d: number): [number, number][] => [[0, 0], [d, d]];

/** Segments in order. `map` pairs a time in the segment with a time in the scene (straight lines between, a repeated time is a cut),
 *  so each film scene keeps its own animation but lands its beats on the voice-over's words. */
export const PITCH: Seg[] = [
  { id: "problem", dur: 16.6, Draw: film("problem"), map: [[0, 0], [5.5, 5.4], [6.9, 8.2], [8.7, 11.7], [11.5, 13.3], [16.0, 20.3], [16.6, 21.2]] },
  { id: "verdict", dur: 5.9, Draw: SceneVerdict, map: same(5.9) },
  { id: "meet", dur: 9.0, Draw: film("meet"), map: [[0, 3.4], [0.9, 5.9], [4.95, 10.3], [5.35, 10.75], [5.9, 12.65], [6.5, 14.65], [9.0, 17.5]] },
  { id: "firstlook", dur: 16.4, Draw: SceneFirstLook, map: same(16.4) },
  { id: "funnel", dur: 17.4, Draw: film("funnel"), map: [[0, 0], [2.9, 4.4], [3.4, 4.9], [6.8, 8.4], [7.4, 10.0], [11.3, 14.6], [11.8, 15.4], [14.0, 17.7], [14.0, 19.9], [16.8, 24.0], [17.4, 24.4]] },
  { id: "checkpoint", dur: 15.1, Draw: film("checkpoint"), map: [[0, 0], [3.4, 4.0], [5.3, 8.8], [7.2, 14.3], [8.9, 15.2], [11.0, 17.5], [11.3, 18.8], [12.95, 21.6], [12.95, 27.0], [14.3, 30.4], [15.1, 31.4]] },
  { id: "tripwire", dur: 8.0, Draw: film("tripwire"), map: [[0, 0.6], [2.5, 4.8], [3.0, 6.6], [4.4, 12.8], [5.45, 14.9], [5.45, 17.5], [7.3, 19.4], [8.0, 20.4]] },
  { id: "proof", dur: 14.8, Draw: film("proof"), map: [[0, 0], [6.9, 8.6], [7.3, 9.0], [10.3, 13.0], [10.3, 18.0], [11.0, 20.9], [14.1, 23.6], [14.8, 24.4]] },
  { id: "result", dur: 7.6, Draw: SceneResult, map: same(7.6) },
];
export const PITCH_STARTS = PITCH.map((_, i) => PITCH.slice(0, i).reduce((s, x) => s + x.dur, 0));
export const PITCH_TOTAL = PITCH.reduce((s, x) => s + x.dur, 0);

/** Scene time for segment time `g`. */
export function mapLocal(map: [number, number][], g: number): number {
  if (g <= map[0][0]) return map[0][1];
  for (let i = map.length - 1; i > 0; i--) {
    const [g0, l0] = map[i - 1], [g1, l1] = map[i];
    if (g >= g0 && g <= g1) return g1 === g0 ? l1 : l0 + ((g - g0) / (g1 - g0)) * (l1 - l0);
  }
  return map[map.length - 1][1];
}

export function locatePitch(t: number): { i: number; g: number } {
  for (let i = 0; i < PITCH.length; i++) {
    if (t < PITCH_STARTS[i] + PITCH[i].dur || i === PITCH.length - 1) return { i, g: Math.min(Math.max(0, t - PITCH_STARTS[i]), PITCH[i].dur) };
  }
  return { i: 0, g: 0 };
}

/** One frame of the pitch at time `t`, as a pure SVG; each segment opens from and closes into a cartoon iris. */
export function PitchFrame({ t }: { t: number }) {
  const { i, g } = locatePitch(t);
  const seg = PITCH[i];
  const Draw = seg.Draw;
  const r = Math.hypot(W, H) * 0.55 * Math.max(0, Math.min(1, g / IRIS, (seg.dur - g) / IRIS));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" role="img" aria-label={`Vigie pitch, part ${i + 1} of ${PITCH.length}`} style={{ display: "block", background: C.ink }}>
      <defs><mask id="pitch-iris"><rect width={W} height={H} fill="black" /><circle cx={W / 2} cy={H / 2} r={r} fill="white" /></mask></defs>
      <rect width={W} height={H} fill={C.ink} />
      <g mask="url(#pitch-iris)"><Draw t={mapLocal(seg.map, g)} /></g>
    </svg>
  );
}
