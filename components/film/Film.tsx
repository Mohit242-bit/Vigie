"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { C } from "@/components/art/kit";
import { SANS } from "@/components/art/props";
import { SCENES, STARTS, TOTAL, fmtTime, locate } from "./scenes";

const W = 1920, H = 1080;
const IRIS = 0.55;

/** Wrap long caption text into at most two lines of about `max` characters. */
function wrap(text: string, max = 62): string[] {
  if (text.length <= max) return [text];
  const words = text.split(" ");
  let a = "";
  const half = text.length / 2;
  for (const w of words) { if ((a + " " + w).trim().length > Math.max(half, text.length - max)) break; a = (a + " " + w).trim(); }
  return [a, text.slice(a.length).trim()];
}

/** One frame of the film at global time `t`, as a pure SVG. */
export function Frame({ t, captions = true, id = "f", crop }: { t: number; captions?: boolean; id?: string; crop?: string }) {
  const { i, local } = locate(t);
  const scene = SCENES[i];
  const Draw = scene.Draw;
  // a cartoon iris: each scene opens from a circle, and the film closes into one
  const open = i === 0 ? Math.min(1, local / IRIS) : Math.min(1, local / IRIS);
  const close = Math.min(1, (scene.dur - local) / IRIS);
  const r = Math.hypot(W, H) * 0.55 * Math.min(open, close);
  const cap = captions ? scene.captions.find((c) => local >= c.from && local <= c.to) : undefined;
  const lines = cap ? wrap(cap.text) : [];
  const capOpacity = cap ? Math.min(1, (local - cap.from) / 0.25, (cap.to - local) / 0.25) : 0;
  return (
    <svg viewBox={crop ?? `0 0 ${W} ${H}`} width="100%" height="100%" role="img" aria-label={`Vigie film, scene ${i + 1}: ${scene.title}`} style={{ display: "block", background: C.ink }}>
      <defs>
        <mask id={`${id}-iris`}><rect width={W} height={H} fill="black" /><circle cx={W / 2} cy={H / 2} r={Math.max(0, r)} fill="white" /></mask>
      </defs>
      <rect width={W} height={H} fill={C.ink} />
      <g mask={`url(#${id}-iris)`}><Draw t={local} /></g>
      {lines.length > 0 && (
        <g opacity={capOpacity} transform={`translate(${W / 2} ${H - 40 - lines.length * 52})`}>
          <rect x={-860} y={-46} width={1720} height={lines.length * 52 + 34} rx={20} fill={C.ink} opacity={0.86} />
          {lines.map((l, k) => <text key={k} y={k * 52} textAnchor="middle" fontSize={40} fontWeight={600} fill="#fffaf0" style={SANS}>{l}</text>)}
        </g>
      )}
    </svg>
  );
}

function readParams() {
  if (typeof window === "undefined") return { t: 0, chrome: true, play: false, board: false, captions: true, og: false };
  const q = new URLSearchParams(window.location.search);
  const t = Number(q.get("t"));
  return { t: Number.isFinite(t) && t > 0 ? Math.min(t, TOTAL) : 0, chrome: q.get("chrome") !== "0", play: q.get("play") === "1", board: q.get("board") === "1", captions: q.get("cc") !== "0", og: q.get("og") === "1" };
}

export function Film() {
  const [ready, setReady] = useState(false);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [board, setBoard] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [og, setOg] = useState(false);
  const last = useRef<number | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = readParams();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only readable after mount
    setT(p.t); setChrome(p.chrome); setBoard(p.board); setCaptions(p.captions); setOg(p.og);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlaying(p.play && !reduce);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!playing) { last.current = null; return; }
    let raf = 0;
    const tick = (now: number) => {
      if (last.current != null) setT((x) => { const n = x + (now - last.current!) / 1000; if (n >= TOTAL) { setPlaying(false); return TOTAL; } return n; });
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const seek = useCallback((x: number) => setT(Math.max(0, Math.min(TOTAL, x))), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); setPlaying((p) => { if (!p && t >= TOTAL) setT(0); return !p; }); }
      else if (e.key === "ArrowRight") seek(t + 5);
      else if (e.key === "ArrowLeft") seek(t - 5);
      else if (e.key === "c") setCaptions((c) => !c);
      else if (e.key === "f") void stage.current?.requestFullscreen?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [t, seek]);

  if (!ready) return <div style={{ background: C.ink, minHeight: "100vh" }} />;
  if (board) return <Storyboard />;
  // A 1.91:1 crop for link previews (app/opengraph-image.png is a screenshot of /film?og=1&t=168 at 1200×630).
  if (og) return <div style={{ width: "100vw", height: "100vh", background: C.ink }} data-film-ready="1"><Frame t={t || 168} captions={false} crop="0 36 1920 1008" /></div>;
  if (!chrome) return <div style={{ width: "100vw", height: "100vh", background: C.ink }} data-film-ready="1"><Frame t={t} captions={captions} /></div>;

  const { i } = locate(t);
  const marks = SCENES.map((s, k) => ({ at: STARTS[k], title: s.title }));
  return (
    <div className="min-h-screen bg-[#0d1626] text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Link href="/welcome" className="font-display text-2xl font-semibold">Vigie</Link>
          <p className="text-sm text-white/70">The film: {fmtTime(TOTAL)}, drawn in code. Every frame is a pure function of time.</p>
          <div className="ml-auto flex gap-3 text-sm">
            <a className="underline decoration-white/40 underline-offset-4 hover:decoration-white" href="/film?board=1">Storyboard</a>
            <Link className="underline decoration-white/40 underline-offset-4 hover:decoration-white" href="/">Open the app</Link>
          </div>
        </div>
        <div ref={stage} className="relative aspect-video w-full overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10">
          <Frame t={t} captions={captions} />
          {!playing && t === 0 && (
            <button onClick={() => setPlaying(true)} className="absolute inset-0 grid place-items-center bg-black/20 transition hover:bg-black/10" aria-label="Play the film">
              <span className="grid h-24 w-24 place-items-center rounded-full bg-white/95 shadow-xl"><span className="ml-2 block h-0 w-0 border-y-[18px] border-l-[30px] border-y-transparent border-l-[#13213a]" /></span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => { if (t >= TOTAL) setT(0); setPlaying((p) => !p); }} className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-[#13213a]" aria-label={playing ? "Pause" : "Play"}>{playing ? "Pause" : t >= TOTAL ? "Replay" : "Play"}</button>
          <span className="w-24 font-mono text-sm tabular-nums text-white/80">{fmtTime(t)} / {fmtTime(TOTAL)}</span>
          <div className="relative min-w-[240px] flex-1">
            <input type="range" min={0} max={TOTAL} step={0.05} value={t} onChange={(e) => { setPlaying(false); seek(Number(e.target.value)); }} className="w-full accent-[#d9a441]" aria-label="Position in the film" />
          </div>
          <label className="flex items-center gap-1.5 text-sm text-white/80"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> Captions</label>
          <button onClick={() => void stage.current?.requestFullscreen?.()} className="rounded-full border border-white/30 px-3 py-1 text-sm">Full screen</button>
        </div>
        <ol className="flex flex-wrap gap-2 text-sm">
          {marks.map((m, k) => (
            <li key={k}><button onClick={() => { setPlaying(false); seek(m.at + 0.6); }} className={`rounded-full px-3 py-1 ${k === i ? "bg-[#d9a441] text-[#13213a]" : "bg-white/10 text-white/80 hover:bg-white/20"}`}>{k + 1}. {m.title} <span className="opacity-60">{fmtTime(m.at)}</span></button></li>
          ))}
        </ol>
        <p className="text-xs text-white/50">Keys: space play/pause · ←/→ 5 s · c captions · f full screen. Stills for any moment: <code>/film?t=42</code>; a clean frame for recording: <code>/film?t=42&amp;chrome=0</code>.</p>
      </div>
    </div>
  );
}

/** Every scene's key frames on one page, with timings and captions: the cartoon storyboard. */
function Storyboard() {
  const rows = SCENES.map((s, k) => ({ s, start: STARTS[k] }));
  return (
    <div className="min-h-screen bg-[#f7f3ea] text-[#13213a]">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-end gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b07a28]">Storyboard</p>
            <h1 className="font-display text-4xl font-semibold">Vigie, the film: {SCENES.length} scenes, {fmtTime(TOTAL)}</h1>
            <p className="mt-2 max-w-3xl text-sm text-[#33435e]">Drawn in code as SVG. Each frame is a pure function of time, so these stills are exactly what the film shows at those moments. The cards and numbers are the real ones from the demo workspace and the evaluation.</p>
          </div>
          <div className="ml-auto flex gap-3 text-sm"><a className="underline underline-offset-4" href="/film">Play the film</a><Link className="underline underline-offset-4" href="/welcome">The story</Link></div>
        </div>
        <div className="space-y-12">
          {rows.map(({ s, start: s0 }, k) => (
            <section key={s.id} aria-labelledby={`sb-${s.id}`}>
              <h2 id={`sb-${s.id}`} className="mb-3 font-display text-2xl font-semibold">{k + 1}. {s.title} <span className="text-base font-normal text-[#33435e]">{fmtTime(s0)}–{fmtTime(s0 + s.dur)}</span></h2>
              <div className="grid gap-4 md:grid-cols-3">
                {s.keyframes.map((kf) => {
                  const cap = s.captions.find((c) => kf >= c.from && kf <= c.to) ?? s.captions.reduce((a, c) => (Math.abs(c.from - kf) < Math.abs(a.from - kf) ? c : a));
                  return (
                    <figure key={kf} className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-[#13213a]/10">
                      <a href={`/film?t=${(s0 + kf).toFixed(1)}`} className="block aspect-video"><Frame t={s0 + kf} captions={false} id={`sb-${s.id}-${kf}`} /></a>
                      <figcaption className="px-3 py-2 text-sm"><span className="font-mono text-xs text-[#b07a28]">{fmtTime(s0 + kf)}</span> {cap.text}</figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
