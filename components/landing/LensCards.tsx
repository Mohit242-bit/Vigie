import Link from "next/link";
import type { ReactNode } from "react";

// The three lenses as the product draws them, in a shallow 3D fan. Pure CSS: the fan opens on hover and the hovered card comes
// forward. Contents are illustrations in the app's own layout; the demo shows each lens with recorded data.

function Dot({ c }: { c: string }) {
  return <span className="h-1.5 w-1.5 rounded-full" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />;
}

function Head({ c, name, right }: { c: string; name: string; right: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-3">
      <Dot c={c} />
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-bone-2">{name}</span>
      <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.16em] text-bone-3">{right}</span>
    </div>
  );
}

function Verified({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/35 bg-moss/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-moss">
      <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden><path d="M2 5.2 4.1 7.2 8 2.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {children}
    </span>
  );
}

function RivalsUI() {
  const diff: [string, "-" | "+"][] = [["Pro · $20 /month", "-"], ["Pro · $25 /month", "+"], ["Teams · $40 /month per user", "-"], ["Teams · $48 /month per user", "+"], ["Annual billing saves 15%", "+"]];
  return (
    <>
      <Head c="#e2603e" name="Rivals" right="scan 3" />
      <div className="px-4 py-4">
        <p className="text-[14px] font-medium text-bone">Brightloom Code <span className="font-normal text-bone-3">· pricing</span></p>
        <div className="mt-3 space-y-1 rounded-lg border border-white/[0.06] bg-black/25 p-2.5 font-mono text-[11px] leading-[1.6]">
          {diff.map(([l, s]) => (
            <p key={l} className={s === "-" ? "text-flare/75 line-through decoration-flare/50" : "text-moss"}><span className="mr-2 inline-block w-2 no-underline">{s === "-" ? "−" : "+"}</span>{l}</p>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2"><Verified>2 of 2 quotes on the page</Verified></div>
        <p className="mt-3 text-[12px] leading-relaxed text-bone-3">3 competing explanations, shuffled, none pre-selected.</p>
      </div>
    </>
  );
}

function OppsUI() {
  const rows: [string, string, number, string][] = [["Online hackathon", "AI agents · 2 weekends", 4, "8 h"], ["Founder meetup", "in your city · evening", 3, "3 h"], ["Pitch challenge", "online · remote jury", 2, "5 h"]];
  return (
    <>
      <Head c="#3fae7a" name="Opportunities" right="12 h / month" />
      <div className="space-y-2 px-4 py-4">
        {rows.map(([t, s, fit, h], i) => (
          <div key={t} className="rounded-lg border border-white/[0.06] bg-black/20 p-2.5">
            <div className="flex items-baseline gap-2">
              <p className="text-[13px] font-medium text-bone">{t}</p>
              <p className="ml-auto font-mono text-[10px] text-bone-3">{h}</p>
            </div>
            <p className="mt-0.5 text-[11.5px] text-bone-3">{s}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="flex gap-0.5" role="img" aria-label={`fit ${fit} of 5`}>{[0, 1, 2, 3, 4].map((k) => <i key={k} className={`h-1 w-3 rounded-full ${k < fit ? "bg-moss" : "bg-white/10"}`} />)}</span>
              <span className="ml-auto flex overflow-hidden rounded-md border border-white/10 text-[10px] text-bone-2">
                {["Go", "Maybe", "Skip"].map((b, k) => <span key={b} className={`px-1.5 py-0.5 ${k ? "border-l border-white/10" : ""} ${i === 0 && k === 0 ? "bg-moss/20 text-moss" : ""}`}>{b}</span>)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function CustomersUI() {
  return (
    <>
      <Head c="#5a92dc" name="Customers" right="hiring now" />
      <div className="px-4 py-4">
        <p className="text-[14px] font-medium text-bone">A seed-stage devtools team <span className="font-normal text-bone-3">· remote</span></p>
        <blockquote className="mt-3 rounded-lg border-l-2 border-tide/60 bg-black/25 px-3 py-2.5 text-[12px] leading-[1.6] text-bone-2">
          “We are 14 engineers shipping every week, with <mark className="rounded bg-tide/20 px-0.5 text-bone">no dedicated QA team</mark> yet.”
        </blockquote>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["5–50 engineers", "ships weekly", "no QA team"].map((m) => <span key={m} className="rounded-md border border-tide/30 bg-tide/10 px-1.5 py-0.5 font-mono text-[9.5px] text-tide">{m}</span>)}
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-bone-3">Draft an opener: every sentence traced to the post. Vigie never sends it.</p>
      </div>
    </>
  );
}

const LENSES = [
  { name: "Rivals", ui: <RivalsUI />, next: "/rivals", body: "What changed on their pricing, changelog, blog and careers pages. Each card quotes the page and offers competing explanations, never a verdict.", source: "Their public pages, robots.txt respected" },
  { name: "Opportunities", ui: <OppsUI />, next: "/opportunities", body: "Hackathons, meetups and challenges ranked by fit, distance and your monthly hour budget. Go, Maybe or Skip is yours to say.", source: "Live listings: Devpost, Devfolio, Unstop, Luma" },
  { name: "Customers", ui: <CustomersUI />, next: "/customers", body: "Companies hiring now whose posts match your ideal customer, with the matching sentence quoted. Nothing is sent to anyone.", source: "The monthly Hacker News “Who is hiring” thread" },
];

const TILT = [
  "lg:[transform:rotateY(16deg)_rotateX(4deg)_translateZ(-30px)]",
  "lg:[transform:rotateX(6deg)_translateZ(10px)]",
  "lg:[transform:rotateY(-16deg)_rotateX(4deg)_translateZ(-30px)]",
];

export function LensCards() {
  return (
    <div>
      <div className="lens-fan grid gap-6 lg:grid-cols-3 lg:gap-5 lg:[perspective:1800px]">
        {LENSES.map((l, i) => (
          <div key={l.name} className="reveal lg:[transform-style:preserve-3d]" style={{ animationDelay: `${i * 90}ms` }}>
            <div className={`lens-card panel overflow-hidden rounded-[20px] transition-transform duration-700 ease-[var(--ease-out-soft)] ${TILT[i]}`}>
              {l.ui}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-5">
        {LENSES.map((l) => (
          <div key={l.name} className="reveal">
            <h3 className="font-display text-[2rem] leading-none text-bone">{l.name}</h3>
            <p className="mt-3 text-[15px] leading-[1.7] text-bone-2">{l.body}</p>
            <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.16em] text-bone-3">{l.source}</p>
            <Link href={`/demo?next=${l.next}`} className="group mt-5 inline-flex items-center gap-2 text-[14px] font-medium text-bone underline decoration-white/20 underline-offset-[6px] transition-colors hover:decoration-lamp">
              See it in the demo <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
            </Link>
          </div>
        ))}
      </div>
      <p className="mt-10 font-mono text-[10.5px] uppercase tracking-[0.16em] text-bone-3">Cards drawn in the app&apos;s own layout. The demo shows each lens with recorded data.</p>
    </div>
  );
}
