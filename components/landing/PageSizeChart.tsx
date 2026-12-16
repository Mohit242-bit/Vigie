"use client";
import { useState } from "react";
import sizes from "@/data/evals/page-sizes.json";

// Horizontal bars: one request holding the old and the new version of a real pricing page, in tokens, against the free tier's
// 8,000-tokens-a-minute window. Groq refuses a request larger than that outright; a smaller one is accepted, and a lighter segment
// shows its ~700-token answer, which counts in the same minute. Status is never colour alone: a refused row carries an icon, the
// legend and the tooltip say it in words, and the same numbers are in the table below.
// Colours (tide #5a92dc "fits", flare #e2603e "refused") pass the dataviz palette validator in dark mode on the panel (#0e1318):
// CVD ΔE 22.6, normal-vision ΔE 27.8, contrast above 3:1.

const LIMIT = sizes.summary.freeTpm;
const ANSWER = sizes.summary.answerTokens;
const MAX = 15000;
const TICKS = [0, 4000, 8000, 12000];
const LABEL_W = "10rem";

type Row = { host: string; request: number; status: "refused" | "fits" };
const ROWS: Row[] = (sizes.pages as { url: string; ok: boolean; request?: number }[])
  .filter((p) => p.ok && p.request)
  .map((p) => ({ host: new URL(p.url).hostname.replace(/^www\./, ""), request: p.request! }))
  .map((p) => ({ ...p, status: p.request > LIMIT ? "refused" as const : "fits" as const }))
  .sort((a, b) => b.request - a.request);

const pct = (v: number) => `${(v / MAX) * 100}%`;
const fmt = (v: number) => v.toLocaleString("en-US");
const compact = (v: number) => `${(v / 1000).toFixed(1)}K`;
const result = (r: Row) =>
  r.status === "refused" ? "Refused: the request alone is over the limit"
    : r.request + ANSWER > LIMIT ? "Accepted, but with its answer it uses the whole minute: the next call waits"
      : `Accepted; with its answer, ${Math.round(((r.request + ANSWER) / LIMIT) * 100)}% of the minute`;
const BAR = { fits: "#5a92dc", refused: "#e2603e" } as const;

function StatusIcon({ s }: { s: Row["status"] }) {
  if (s === "fits") return <span className="inline-block w-3.5" aria-hidden />;
  return <svg viewBox="0 0 14 14" className="inline-block h-3.5 w-3.5 shrink-0" aria-hidden><circle cx="7" cy="7" r="7" fill="#e2603e" /><path d="M4.5 4.5l5 5M9.5 4.5l-5 5" stroke="#05070a" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}

export function PageSizeChart() {
  const [hover, setHover] = useState<number | null>(null);
  const track = (v: number) => `calc(${LABEL_W} + (100% - ${LABEL_W}) * ${v / MAX})`;
  return (
    <figure className="panel rounded-[22px] p-5 sm:p-7">
      <figcaption>
        <p className="text-[15px] font-medium text-bone">One request with the old and the new page, in tokens</p>
        <p className="mt-1 text-[12.5px] text-bone-3">{ROWS.length} public pricing pages, read on {sizes.summary.measuredAt.slice(0, 10)}. Groq&apos;s free tier allows {fmt(LIMIT)} tokens a minute per model.</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-bone-2" aria-label="Legend">
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm" style={{ background: BAR.fits }} aria-hidden />Accepted</li>
          <li className="flex items-center gap-1.5"><StatusIcon s="refused" /><span className="h-2.5 w-4 rounded-sm" style={{ background: BAR.refused }} aria-hidden />Refused before the model reads a word</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm opacity-30" style={{ background: BAR.fits }} aria-hidden />Its answer (≈{ANSWER} tokens), counted in the same minute</li>
        </ul>
      </figcaption>

      <div className="relative mt-8" onPointerLeave={() => setHover(null)}>
        {/* gridlines and the limit, drawn behind the rows */}
        {TICKS.map((v) => <div key={v} aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-white/[0.07]" style={{ left: track(v) }} />)}
        <div aria-hidden className="pointer-events-none absolute -top-6 bottom-0 border-l-2 border-dashed border-bone/60" style={{ left: track(LIMIT) }}>
          <span className="absolute -top-0.5 left-1.5 whitespace-nowrap font-mono text-[10.5px] text-bone">limit {fmt(LIMIT)}</span>
        </div>
        <ul className="relative space-y-1">
          {ROWS.map((r, i) => (
            <li key={r.host}
              tabIndex={0}
              aria-label={`${r.host}: ${fmt(r.request)} tokens. ${result(r)}.`}
              onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              className="group relative flex h-7 items-center rounded-md outline-none transition-colors hover:bg-white/[0.035] focus-visible:bg-white/[0.05]">
              <span className="flex shrink-0 items-center justify-end gap-1.5 pr-3 text-right font-mono text-[11px] text-bone-2" style={{ width: LABEL_W }}>
                <span className="truncate">{r.host}</span><StatusIcon s={r.status} />
              </span>
              <span className="relative h-full flex-1">
                <span className="absolute top-1/2 h-[18px] -translate-y-1/2 rounded-r-[4px] transition-opacity group-hover:opacity-90" style={{ left: 0, width: pct(r.request), background: BAR[r.status] }} />
                <span className="absolute top-1/2 h-[18px] -translate-y-1/2 rounded-r-[4px] opacity-30" style={{ left: `calc(${pct(r.request)} + 2px)`, width: pct(ANSWER), background: BAR[r.status] }} />
                <span className="absolute top-1/2 ml-1 hidden -translate-y-1/2 rounded bg-[#10161b] px-1 font-mono text-[10.5px] tabular-nums text-bone-3 sm:block" style={{ left: `calc(${pct(r.request + ANSWER)} + 2px)` }}>{compact(r.request)}</span>
              </span>
              {hover === i && (
                <span role="tooltip" className="pointer-events-none absolute z-10 rounded-lg border border-white/10 bg-[#1c242c] px-3 py-2 text-xs text-bone shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]" style={{ left: `min(${track(r.request)}, calc(100% - 15rem))`, bottom: "calc(100% + 6px)" }}>
                  <span className="block text-sm font-semibold tabular-nums">{fmt(r.request)} tokens</span>
                  <span className="block text-bone-2">{r.host}</span>
                  <span className="mt-0.5 block max-w-[14rem] text-bone-2">{result(r)}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div aria-hidden className="relative mt-2 h-4 font-mono text-[10.5px] tabular-nums text-bone-3">
          {TICKS.map((v) => <span key={v} className="absolute -translate-x-1/2" style={{ left: track(v) }}>{v ? `${v / 1000}K` : "0"}</span>)}
        </div>
      </div>

      <p className="mt-5 text-[12px] leading-relaxed text-bone-3">
        Estimated from each page&apos;s text at {sizes.summary.charsPerToken} characters per token plus the prompt: about the mean of Groq&apos;s own counts on
        three of these pages (4.0 to 4.6), so a page within some 8% of the line could fall either side. FreshBooks was refused for real
        (HTTP 413, 8,987 tokens requested). Four more pages could not be read: not found, blocked, or JavaScript-only. Sizes only; no page text is kept.
      </p>
      <details className="mt-4 text-[12px] text-bone-2">
        <summary className="cursor-pointer font-medium text-bone">Show the numbers as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-bone-3"><tr><th className="py-1 pr-3 font-medium">Page</th><th className="py-1 pr-3 font-medium">Tokens in one request</th><th className="py-1 pr-3 font-medium">With a {ANSWER}-token answer</th><th className="py-1 font-medium">Result</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.host} className="border-t border-white/[0.07]"><td className="py-1 pr-3">{r.host}</td><td className="py-1 pr-3">{fmt(r.request)}</td><td className="py-1 pr-3">{fmt(r.request + ANSWER)}</td><td className="py-1">{result(r)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
