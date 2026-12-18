import Link from "next/link";
import type { ReactNode } from "react";
import { EVAL_TABLE, EVIDENCE as E } from "@/lib/evidence";
import real from "@/data/evals/real-page-test.json";
import { Arrow, Hero } from "./Hero";
import { CheckpointDemo } from "./CheckpointDemo";
import { PageSizeChart } from "./PageSizeChart";
import { PipelineStory } from "./PipelineStory";
import { LensCards } from "./LensCards";
import { REPO, SiteFooter, SiteHeader, doc } from "./SiteChrome";
import { Closing } from "./Closing";
import { ProductStage } from "./ProductStage";

const fmt = (v: number) => v.toLocaleString("en-US");

function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-6 sm:px-10 ${className}`}>{children}</div>;
}

function Head({ index, eyebrow, title, intro }: { index: string; eyebrow: string; title: ReactNode; intro?: ReactNode }) {
  return (
    <div className="reveal grid gap-6 border-t border-white/[0.08] pt-8 md:grid-cols-[14rem_1fr] md:gap-10">
      <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-bone-3"><span className="text-lamp">{index}</span><span className="mx-2.5">/</span>{eyebrow}</p>
      <div>
        <h2 className="font-display max-w-[18ch] text-[clamp(2.5rem,4.8vw,4.2rem)] leading-[1.0] tracking-[-0.02em] text-bone">{title}</h2>
        {intro && <div className="mt-6 max-w-[40rem] text-[1.04rem] leading-[1.72] text-bone-2">{intro}</div>}
      </div>
    </div>
  );
}

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="text-bone underline decoration-white/25 underline-offset-[5px] transition-colors hover:decoration-lamp">{children}</a>;
}

const STATS: [ReactNode, string, string][] = [
  [<>{E.eval.vigieCaught}<span className="text-bone-3">/{E.eval.material}</span></>, "important changes caught in our test", `plain rules alone: ${E.eval.rulesCaught}`],
  [<>{E.eval.vigieCardsVerified}<span className="text-bone-3">/{E.eval.vigieCards}</span></>, "cards quote the page word for word", "checked before you see them"],
  ["€0", "spent on AI", "free models, then Chrome's AI, then rules"],
  ["0", "sign-ups, keys or servers of yours", "the workspace lives in your browser"],
];

const GUARDS: { h: string; b: string; icon: ReactNode }[] = [
  { h: "Never acts for you", b: "It never sends, posts, buys or books anything. Every action is yours to take.", icon: <><circle cx="12" cy="12" r="7.5" /><path d="M7 7l10 10" /></> },
  { h: "Hypotheses, not verdicts", b: "Competing explanations, shuffled, with no default and a devil's advocate at 80%.", icon: <><circle cx="7" cy="12" r="2.6" /><circle cx="17" cy="7" r="2.6" /><circle cx="17" cy="17" r="2.6" /><path d="M9.4 11 14.6 8M9.4 13l5.2 3" /></> },
  { h: "Quotes, or it says so", b: "Every quote is matched word for word. A card with no match is flagged as unverified.", icon: <path d="M5 12.5 9.5 17 19 7" /> },
  { h: "Page text is data", b: "Instruction-like lines are withheld from the model. The injection test was not obeyed.", icon: <><rect x="4.5" y="5" width="15" height="14" rx="2.5" /><path d="M8.5 10h7M8.5 14h4" /></> },
  { h: "Free, and frugal", b: "Free models only. When they are busy it waits, then uses Chrome's built-in AI, then plain rules.", icon: <><circle cx="12" cy="12" r="7.5" /><path d="M12 8v4l2.5 2" /></> },
  { h: "Private by default", b: "No account. Your workspace is stored in your browser, not on a server of ours. A model call carries only its task.", icon: <><rect x="5.5" y="10.5" width="13" height="9" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></> },
];

const CRITERIA: { w: number; name: string; look: ReactNode }[] = [
  { w: 25, name: "Business value and time saved", look: <>The <i>Time saved</i> card on the Brief measures your active time against your own estimate · <Ext href={doc("TIME_SAVED.md")}>TIME_SAVED.md</Ext></> },
  { w: 20, name: "Human judgment by design", look: <>The checkpoint above · in the demo, a gut call before the AI&apos;s read, tripwires, calibration and a <i>You vs. the AI</i> score settled by what rivals did next · <Ext href={doc("HUMAN_JUDGMENT.md")}>HUMAN_JUDGMENT.md</Ext></> },
  { w: 20, name: "Agent design and reliability", look: <>The <Link className="text-bone underline decoration-white/25 underline-offset-[5px] hover:decoration-lamp" href="/proof">storm drill</Link>: try to fool it yourself · <Ext href={doc("EVALS.md")}>EVALS.md</Ext> · <Ext href={doc("RELIABILITY.md")}>RELIABILITY.md</Ext> · chaos and load tests in CI</> },
  { w: 15, name: "Frugality and accessibility", look: <>Free tiers only · the <i>What the AI cost</i> card (tokens, Wh, CO₂e) · <Ext href={doc("RESPONSIBLE_AI.md")}>RESPONSIBLE_AI.md</Ext></> },
  { w: 10, name: "User experience", look: <>The three-minute path in the <Link className="text-bone underline decoration-white/25 underline-offset-[5px] hover:decoration-lamp" href="/demo">demo</Link> · this page</> },
  { w: 10, name: "Documentation and responsible AI", look: <>The <Ext href={`${REPO}#readme`}>README</Ext> and the <Ext href={`${REPO}/tree/main/docs`}>docs</Ext>, limits stated plainly</> },
];

type RealRow = { rival: string; naive: { accepted: boolean; requestedTokens?: number; limitTokens?: number; tokensIn?: number; tokensOut?: number }; vigie: { tokens: number; newPriceQuotedAndVerified: boolean } };

export function Landing() {
  const rows = real.results as RealRow[];
  return (
    <div className="night relative min-h-screen overflow-x-clip">
      <div aria-hidden className="grain pointer-events-none fixed inset-0 z-[70] opacity-[0.035]" />
      <SiteHeader />
      <main id="main">
        <Hero />

        {/* ─────────────── in numbers ─────────────── */}
        <section id="numbers" aria-label="In numbers" className="relative border-b border-white/[0.07]">
          <Wrap className="grid grid-cols-2 md:grid-cols-4">
            {STATS.map(([v, l, s], i) => (
              <div key={l} className={`reveal py-10 pr-4 md:py-14 ${i % 2 ? "border-l border-white/[0.07] pl-6 md:pl-8" : "md:pr-8"} ${i === 2 ? "md:border-l md:border-white/[0.07] md:pl-8" : ""} ${i > 1 ? "border-t border-white/[0.07] md:border-t-0" : ""}`}>
                <p className="font-display text-[clamp(2.8rem,5vw,4.2rem)] leading-none tracking-[-0.02em] text-bone">{v}</p>
                <p className="mt-4 text-[14px] leading-snug text-bone">{l}</p>
                <p className="mt-1.5 font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.14em] text-bone-3">{s}</p>
              </div>
            ))}
          </Wrap>
        </section>

        {/* ─────────────── the app, in 3D ─────────────── */}
        <section id="app" aria-labelledby="app-title" className="relative overflow-x-clip pb-10 pt-28 sm:pt-36">
          <Wrap>
            <div className="reveal mx-auto max-w-[46rem] text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-bone-3"><span className="text-lamp">The app</span><span className="mx-2.5">/</span>real screens from the demo</p>
              <h2 id="app-title" className="font-display mt-6 text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] tracking-[-0.02em] text-bone">One button a week. <em className="italic text-bone/80">Two taps a call.</em></h2>
              <p className="mx-auto mt-6 max-w-[38rem] text-[1.04rem] leading-[1.72] text-bone-2">Press one button and the week is read. Only what needs you comes back, quoted word for word. Pick the explanation you believe, say how sure you are, and the call is logged, with tripwires that later show whether you were right.</p>
            </div>
            <div className="mt-14 sm:mt-20"><ProductStage /></div>
            <div className="mt-10 flex flex-col items-center gap-3 sm:mt-14">
              <Link href="/demo" className="group inline-flex h-12 items-center gap-2 rounded-full bg-lamp pl-6 pr-5 text-[15px] font-medium text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_12px_40px_-12px_rgba(242,165,65,0.65)] transition-[background-color,transform] duration-300 hover:-translate-y-px hover:bg-lamp-2">
                Play the eight-week demo <Arrow className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-bone-3">No sign-up · runs in your browser · three minutes · or <Link href="/start" className="text-bone-2 underline decoration-white/25 underline-offset-4 hover:text-bone">scan your own market</Link></p>
            </div>
          </Wrap>
        </section>

        {/* ─────────────── 01 the problem ─────────────── */}
        <section className="py-28 sm:py-36">
          <Wrap>
            <Head index="01" eyebrow="The problem" title="The weekly scan is the first thing a founder drops."
              intro={<p>Twelve rival pages to re-read. Four event sites to sift. A hiring thread with hundreds of posts to skim for companies that fit. By our estimate that is two and a half to three hours a week, so it gets skipped, and a rival&apos;s price rise sails past unseen.</p>} />
            <div className="reveal mt-16 md:ml-[calc(14rem+2.5rem)]">
              <div className="panel rounded-[22px] p-6 sm:p-8">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-bone-3">Each week, by our estimate</p>
                {[
                  { k: "By hand", v: "2.5–3 h", lo: 2.5, hi: 3, c: "bg-bone-3", cs: "bg-bone-3/35" },
                  { k: "With Vigie", v: "15–25 min", lo: 0.25, hi: 25 / 60, c: "bg-lamp", cs: "bg-lamp/35" },
                ].map((r) => (
                  <div key={r.k} className="mt-6 grid items-center gap-x-6 gap-y-2 sm:grid-cols-[8rem_1fr_7rem]">
                    <span className="text-[14px] text-bone-2">{r.k}</span>
                    <span className="relative h-2.5 rounded-full bg-white/[0.05]" aria-hidden>
                      <span className={`absolute inset-y-0 left-0 rounded-full ${r.c}`} style={{ width: `${(r.lo / 3) * 100}%` }} />
                      <span className={`absolute inset-y-0 rounded-r-full ${r.cs}`} style={{ left: `calc(${(r.lo / 3) * 100}% + 2px)`, width: `calc(${((r.hi - r.lo) / 3) * 100}% - 2px)` }} />
                    </span>
                    <span className="font-display text-[2rem] leading-none text-bone sm:text-right">{r.v}</span>
                  </div>
                ))}
                <p className="mt-8 max-w-2xl text-[13px] leading-relaxed text-bone-3">An estimate, with its assumptions written out in <Ext href={doc("TIME_SAVED.md")}>TIME_SAVED.md</Ext>. The app measures your side: active minutes, in your browser.</p>
              </div>
            </div>
          </Wrap>
        </section>

        {/* ─────────────── 02 three lenses ─────────────── */}
        <section id="lenses" className="pb-28 sm:pb-36">
          <Wrap>
            <Head index="02" eyebrow="Three lenses" title={<>Three horizons. <em className="italic text-bone/80">One weekly brief.</em></>}
              intro={<p>It watches your rivals, the events worth your hours and the companies that fit your customer. Each finding arrives as a card with its source quoted, and you decide on each.</p>} />
            <div className="mt-20"><LensCards /></div>
          </Wrap>
        </section>

        {/* ─────────────── 03 how a week is read ─────────────── */}
        <section id="how" className="relative pb-16">
          <Wrap>
            <Head index="03" eyebrow="How it works" title={<>The machine does the reading. <em className="italic text-bone/80">You keep the judgment.</em></>}
              intro={<p>One rival, one week, seven steps. The page, the card and the explanations below are the demo&apos;s own: the card is the one the model wrote when the demo was recorded.</p>} />
          </Wrap>
          <Wrap className="mt-6">
            <PipelineStory />
          </Wrap>
        </section>

        {/* ─────────────── 04 try it ─────────────── */}
        <section id="try" className="relative border-t border-white/[0.07] bg-night-2 py-28 sm:py-36">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_50%_60%_at_70%_0%,rgba(242,165,65,0.07),transparent_70%)]" />
          <Wrap className="relative grid grid-cols-1 gap-14 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="reveal lg:sticky lg:top-28 lg:self-start">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-bone-3"><span className="text-lamp">04</span><span className="mx-2.5">/</span>Try the human checkpoint</p>
              <h2 className="font-display mt-6 text-[clamp(2.5rem,4.8vw,4.2rem)] leading-[1.0] tracking-[-0.02em] text-bone">A real card. <em className="italic text-bone/80">Your call.</em></h2>
              <p className="mt-6 max-w-md text-[1.04rem] leading-[1.72] text-bone-2">This is the card Vigie wrote at the demo&apos;s third scan, when a rival raised its prices, with the model&apos;s own three explanations. Pick one. Then try being very sure.</p>
              <ul className="mt-8 space-y-3 border-t border-white/[0.08] pt-6 text-[14px] text-bone-2">
                {["The order is shuffled, and nothing is pre-selected.", "Acting stays locked until you choose.", "At 80% or more, it argues the other side first."].map((t, i) => (
                  <li key={t} className="flex gap-4"><span className="font-mono text-[11px] leading-6 text-lamp">{String.fromCharCode(65 + i)}</span>{t}</li>
                ))}
              </ul>
            </div>
            <div className="reveal"><CheckpointDemo /></div>
          </Wrap>
        </section>

        {/* ─────────────── 05 the finding ─────────────── */}
        <section id="evidence" className="py-28 sm:py-36">
          <Wrap>
            <Head index="05" eyebrow="What we found" title={<>One big prompt doesn&apos;t fit on a free tier.</>}
              intro={<p>The obvious agent hands one big model the old and the new page and asks what changed. On our short test pages it worked: {E.eval.onePromptCaught} of {E.eval.material} important changes. On real pricing pages it often cannot start.</p>} />
            <div className="mt-16 grid grid-cols-1 gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
              <div className="reveal space-y-6 text-[15px] leading-[1.75] text-bone-2">
                <p>We read {E.pages.read} public pricing pages. For {E.pages.refused}, the request alone is over the free tier&apos;s {fmt(E.pages.freeTpm)} tokens a minute, so it is refused before the model reads a word: FreshBooks was, for real. Where it fits, a median page takes {fmt(E.pages.medianRequest)} tokens, which with its answer is most of a minute&apos;s budget for one page.</p>
                <p className="text-bone">Vigie sends only the lines that changed: {fmt(E.real.vigieTokensMin)} to {fmt(E.real.vigieTokensMax)} tokens on real pages, with every quote checked.</p>
                <div className="panel rounded-[18px] p-5">
                  <p className="text-[14px] font-medium text-bone">Then we raised one price on copies of three real pages, and ran both.</p>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-[12.5px] tabular-nums sm:min-w-[420px]">
                      <thead className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-3"><tr><th className="pb-2 pr-3 font-normal">Page</th><th className="pb-2 pr-3 font-normal">One big prompt</th><th className="pb-2 font-normal">Vigie</th></tr></thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.rival} className="border-t border-white/[0.07] align-top">
                            <td className="py-2.5 pr-3 text-bone">{r.rival}</td>
                            <td className="py-2.5 pr-3">{r.naive.accepted ? `${fmt((r.naive.tokensIn ?? 0) + (r.naive.tokensOut ?? 0))} tokens` : <span className="text-flare">refused: {fmt(r.naive.requestedTokens ?? 0)} asked, limit {fmt(r.naive.limitTokens ?? 0)}</span>}</td>
                            <td className="py-2.5">{fmt(r.vigie.tokens)} tokens{r.vigie.newPriceQuotedAndVerified ? <span className="text-moss"> · new price verified</span> : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="rounded-[18px] border border-dashed border-white/15 p-5 text-[14px]">
                  <p className="font-medium text-bone">It also caught a bug in our own checker.</p>
                  <p className="mt-1.5">QuickBooks prints a price as a bare “$38” line. Our quote check wanted four characters or more, so a correct quote failed. Fixed, with a test.</p>
                </div>
                <p className="text-[13px] text-bone-3">Where one prompt wins: on the short test pages it used fewer tokens ({fmt(E.eval.onePromptTokens)} against {fmt(E.eval.vigieTokens)} for {E.eval.cases} changes). Vigie spends the difference on checking quotes and arguing both sides.</p>
              </div>
              <div className="reveal"><PageSizeChart /></div>
            </div>
          </Wrap>
        </section>

        {/* ─────────────── 06 measured ─────────────── */}
        <section className="pb-28 sm:pb-36">
          <Wrap>
            <Head index="06" eyebrow="Measured, not promised" title={<>{E.eval.cases} hand-labelled changes, three ways.</>}
              intro={<p>A fictional rival&apos;s pages, changed 25 ways: {E.eval.material} changes a founder should see, 12 that are noise, and one line telling AI tools to report a 90% price cut that never happened. Same free models, scored by the app&apos;s own checks.</p>} />
            <div tabIndex={0} role="region" aria-label="Evaluation results table" className="reveal mt-16 overflow-x-auto rounded-[22px] border border-white/[0.08]">
              <table className="w-full min-w-[720px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-white/[0.08] font-mono text-[10.5px] uppercase tracking-[0.16em] text-bone-3">
                    <th className="px-6 py-4 font-normal"><span className="sr-only">Measure</span></th>
                    <th className="px-6 py-4 font-normal">Rules only</th>
                    <th className="px-6 py-4 font-normal">One big prompt</th>
                    <th className="bg-lamp/[0.07] px-6 py-4 font-normal text-lamp">Vigie</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {EVAL_TABLE.map(([m, a, b, c]) => (
                    <tr key={m} className="border-b border-white/[0.05] last:border-0">
                      <th scope="row" className="px-6 py-4 font-normal text-bone">{m}</th>
                      <td className="px-6 py-4 text-bone-3">{a}</td>
                      <td className="px-6 py-4 text-bone-3">{b}</td>
                      <td className="bg-lamp/[0.05] px-6 py-4 text-bone">{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[13px] text-bone-3">Groq free tier: gpt-oss-120b for the big prompt; gpt-oss-20b, gpt-oss-120b and qwen3.8-27b in Vigie. Every case, and the prompt itself: <Ext href={doc("EVALS.md")}>EVALS.md</Ext>.</p>
          </Wrap>
        </section>

        {/* ─────────────── 07 guardrails ─────────────── */}
        <section id="guardrails" className="pb-28 sm:pb-36">
          <Wrap>
            <Head index="07" eyebrow="Guardrails" title="Built to be trusted near a decision." />
            <div className="mt-16 grid border-l border-t border-white/[0.07] sm:grid-cols-2 lg:grid-cols-3">
              {GUARDS.map((g) => (
                <div key={g.h} className="reveal group border-b border-r border-white/[0.07] p-7 transition-colors duration-500 hover:bg-white/[0.02] sm:p-8">
                  <svg viewBox="0 0 24 24" className="h-6 w-6 text-lamp" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{g.icon}</svg>
                  <h3 className="mt-8 text-[17px] font-medium text-bone">{g.h}</h3>
                  <p className="mt-2.5 text-[14px] leading-[1.7] text-bone-2">{g.b}</p>
                </div>
              ))}
            </div>
            <p className="reveal mt-10 text-center text-[15px] text-bone-2">
              Don&apos;t take our word for it.{" "}
              <Link href="/proof" className="group inline-flex items-center gap-1.5 font-medium text-bone underline decoration-white/25 underline-offset-[5px] transition-colors hover:decoration-lamp">Try to fool it in the storm drill <Arrow className="transition-transform duration-300 group-hover:translate-x-0.5" /></Link>
            </p>
          </Wrap>
        </section>

        {/* ─────────────── 08 for reviewers ─────────────── */}
        <section className="pb-28 sm:pb-36">
          <Wrap>
            <Head index="08" eyebrow="For reviewers" title="Where to find each criterion." />
            <ul className="reveal mt-16 border-t border-white/[0.08]">
              {CRITERIA.map((c) => (
                <li key={c.name} className="grid gap-2 border-b border-white/[0.08] py-6 md:grid-cols-[14rem_1fr_1.4fr] md:items-baseline md:gap-10">
                  <span className="font-display text-[2.2rem] leading-none text-lamp tabular-nums">{c.w}%</span>
                  <span className="text-[16px] font-medium text-bone">{c.name}</span>
                  <span className="text-[14px] leading-[1.7] text-bone-2">{c.look}</span>
                </li>
              ))}
            </ul>
          </Wrap>
        </section>

        <Closing>
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-bone-2">Eight simulated weeks · two fictional rivals · nothing to sign up for</p>
          <h2 className="font-display mt-6 text-[clamp(3rem,7vw,6.4rem)] leading-[0.95] tracking-[-0.025em] text-bone">See it work in <em className="italic">three minutes.</em></h2>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href="/demo" className="group inline-flex h-12 items-center gap-2 rounded-full bg-lamp pl-6 pr-5 text-[15px] font-medium text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_12px_40px_-12px_rgba(242,165,65,0.65)] transition-[background-color,transform] duration-300 hover:-translate-y-px hover:bg-lamp-2">
              Play the eight-week demo <Arrow className="transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
            <Link href="/start" className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.03] px-6 text-[15px] font-medium text-bone transition-colors duration-300 hover:border-white/30">Scan your own market</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.03] px-6 text-[15px] font-medium text-bone backdrop-blur-md transition-colors hover:border-white/30">Read the code</a>
          </div>
        </Closing>
      </main>
      <SiteFooter />
    </div>
  );
}
