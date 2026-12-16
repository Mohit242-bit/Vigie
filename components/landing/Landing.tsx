import Link from "next/link";
import type { ReactNode } from "react";
import { EVAL_TABLE, EVIDENCE as E } from "@/lib/evidence";
import real from "@/data/evals/real-page-test.json";
import { C } from "@/components/art/kit";
import { Island, Lens, Pier, RivalShip } from "@/components/art/props";
import { HeroScene } from "./HeroScene";
import { CheckpointDemo } from "./CheckpointDemo";
import { PageSizeChart } from "./PageSizeChart";

const REPO = "https://github.com/Mohit242-bit/Vigie";
const doc = (f: string) => `${REPO}/blob/main/docs/${f}`;
const fmt = (v: number) => v.toLocaleString("en-US");

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.22em] text-brass">{children}</p>;
}
function H2({ children }: { children: ReactNode }) {
  return <h2 className="font-display mt-3 max-w-3xl text-3xl font-semibold leading-tight text-ink sm:text-4xl">{children}</h2>;
}
function Section({ id, children, tone }: { id?: string; children: ReactNode; tone?: "deep" | "ink" }) {
  const bg = tone === "deep" ? "bleed bg-paper-deep/60" : tone === "ink" ? "bleed bg-ink text-white" : "";
  return (
    <section id={id} className={`${bg} py-16 sm:py-20`}>
      <div className={tone ? "mx-auto max-w-5xl px-4" : ""}>{children}</div>
    </section>
  );
}
function Ext({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline decoration-brass/60 decoration-2 underline-offset-4 hover:decoration-brass">{children}</a>;
}

const LENSES = [
  {
    name: "Rivals", colour: C.coral, tone: "bg-coral-soft", next: "/rivals",
    art: (t: number) => (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={40} width={400} height={200} fill={C.sea} /><g transform="translate(0 70) scale(0.5)"><RivalShip t={t} tag="$25" /></g></>),
    body: "What changed on their pricing, changelog, blog and careers pages. Each card quotes the page and offers competing explanations, never a verdict.",
    source: "Their public pages, fetched like a browser would, robots.txt respected.",
  },
  {
    name: "Opportunities", colour: C.kelp, tone: "bg-kelp-soft", next: "/opportunities",
    art: (t: number) => (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={50} width={400} height={200} fill={C.sea} /><g transform="translate(0 70) scale(0.62)"><Island t={t} /></g></>),
    body: "Hackathons, meetups and challenges ranked by fit, distance and your monthly hour budget. Go, Maybe or Skip is yours to say.",
    source: "Live listings from Devpost, Devfolio, Unstop and Luma.",
  },
  {
    name: "Customers", colour: C.harbor, tone: "bg-harbor-soft", next: "/customers",
    art: (t: number) => (<><rect x={-200} y={-200} width={400} height={400} fill={C.skyMid} /><rect x={-200} y={60} width={400} height={200} fill={C.sea} /><g transform="translate(0 70) scale(0.66)"><Pier t={t} /></g></>),
    body: "Companies hiring now whose posts match your ideal customer, with the matching sentence quoted. Nothing is sent to anyone.",
    source: "The monthly Hacker News “Who is hiring” thread.",
  },
];

const MACHINE = [
  ["Same page as last week?", "Skipped by plain code. No AI, no cost."],
  ["Something changed?", "Only the changed lines move on, not the whole page."],
  ["A small free model sorts them.", "What it drops stays in the Decision log. One click puts it back."],
  ["A bigger free model explains what is left.", "Two or three competing explanations, each with tripwires that would prove it."],
  ["Every quote is checked.", "Word for word against the page. Lines that read like orders to an AI never reach the model."],
];
const HUMAN = [
  ["You pick what you believe, and how sure you are.", "Explanations come shuffled, none pre-selected, so the list can't pick for you."],
  ["At 80% or more, Vigie argues the other side.", "The strongest alternatives and your own track record, before you lock it in."],
  ["Tripwires settle your call.", "When the evidence shows up in a later scan, the call is scored, and your calibration builds week by week."],
];


const CRITERIA: { w: number; name: string; look: ReactNode }[] = [
  { w: 25, name: "Business value and time saved", look: <>The <i>Time saved</i> card on the Brief measures your active time against your own estimate · <Ext href={doc("TIME_SAVED.md")}>TIME_SAVED.md</Ext></> },
  { w: 20, name: "Human judgment by design", look: <>The checkpoint above · tripwires, calibration and <i>How you used the AI</i> in the demo · <Ext href={doc("HUMAN_JUDGMENT.md")}>HUMAN_JUDGMENT.md</Ext></> },
  { w: 20, name: "Agent design and reliability", look: <><Ext href={doc("EVALS.md")}>EVALS.md</Ext> · <Ext href={doc("RELIABILITY.md")}>RELIABILITY.md</Ext> · chaos and load tests in CI · the finding above</> },
  { w: 15, name: "Frugality and accessibility", look: <>Free tiers only · the <i>What the AI cost</i> card (tokens, Wh, CO₂e) · <Ext href={doc("RESPONSIBLE_AI.md")}>RESPONSIBLE_AI.md</Ext></> },
  { w: 10, name: "User experience", look: <>The three-minute path in the <Link className="font-medium underline decoration-brass/60 decoration-2 underline-offset-4" href="/demo">demo</Link> · <Link className="font-medium underline decoration-brass/60 decoration-2 underline-offset-4" href="/film">the film</Link></> },
  { w: 10, name: "Documentation and responsible AI", look: <>The <Ext href={`${REPO}#readme`}>README</Ext> and the <Ext href={`${REPO}/tree/main/docs`}>docs</Ext>, limits stated plainly</> },
];

const GUARDS: [string, string][] = [
  ["Never acts for you", "It never sends, posts, buys or books anything. Every action is yours to take."],
  ["Hypotheses, not verdicts", "Competing explanations, shuffled, with no default and a devil's advocate at 80%."],
  ["Quotes, or it says so", "Every quote is matched word for word. A card with no match is flagged as unverified."],
  ["Page text is data", "Instruction-like lines are withheld from the model. The injection test was not obeyed."],
  ["Free, and frugal", "Free models only. When they are busy it waits, then uses Chrome's built-in AI, then plain rules."],
  ["Private by default", "No account. Your workspace is stored in your browser, not on a server of ours. A model call carries only its task."],
];

type RealRow = { rival: string; naive: { accepted: boolean; requestedTokens?: number; limitTokens?: number; tokensIn?: number; tokensOut?: number }; vigie: { tokens: number; newPriceQuotedAndVerified: boolean } };

export function Landing() {
  const rows = real.results as RealRow[];
  return (
    <div className="text-ink">
      {/* ─────────────── hero ─────────────── */}
      <section className="bleed -mt-8 overflow-hidden bg-gradient-to-b from-[#f3dcb6] via-[#f8ead2] to-paper">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 pb-12 pt-14 md:grid-cols-[1.15fr_0.85fr] md:pb-16 md:pt-20">
          <div>
            <Eyebrow>A weekly market scan for founders</Eyebrow>
            <h1 className="font-display mt-4 text-5xl font-semibold leading-[1.04] tracking-tight text-ink sm:text-[3.35rem]">
              The lookout spots.<br />
              <span className="relative inline-block">You steer.
                <svg aria-hidden viewBox="0 0 300 20" className="absolute -bottom-3 left-0 h-4 w-full" preserveAspectRatio="none"><path d="M3 14 Q90 4 170 10 T297 7" fill="none" stroke="#b07a28" strokeWidth="5" strokeLinecap="round" /></svg>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-soft">
              Every week Vigie reads your rivals&apos; pages, the events worth your hours and the companies that fit your customer.
              It shows only what needs a decision, quotes the page word for word, and leaves every call to you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/demo" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-ink/20 transition hover:-translate-y-0.5 hover:shadow-xl">Open the demo →</Link>
              <Link href="/film" className="flex items-center gap-2 rounded-full border border-ink/20 bg-white/70 px-5 py-3 text-sm font-semibold text-ink backdrop-blur transition hover:border-ink/40">
                <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-ink"><span className="ml-0.5 block h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-white" /></span>
                Watch the film <span className="font-normal text-ink-soft">2:52</span>
              </Link>
              <Link href="/onboarding" className="px-2 text-sm font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline">or set up your startup</Link>
            </div>
            <p className="mt-4 text-xs text-ink-soft">No sign-up, no key, no AI quota: the demo replays answers recorded once from free models.</p>
          </div>
          <div className="relative">
            <div className="aspect-[1200/860] overflow-hidden rounded-[2rem] shadow-2xl shadow-ink/20 ring-1 ring-ink/10"><HeroScene /></div>
            <p className="font-hand absolute -bottom-7 right-3 rotate-[-2deg] text-xl text-ink-soft">drawn in code, like the film</p>
          </div>
        </div>
      </section>

      {/* ─────────────── proof strip ─────────────── */}
      <section aria-label="In numbers" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-ink/10 ring-1 ring-ink/10 md:grid-cols-4">
        {[
          [`${E.eval.vigieCaught} of ${E.eval.material}`, "important changes caught in our test", `plain rules alone: ${E.eval.rulesCaught}`],
          [`${E.eval.vigieCardsVerified} of ${E.eval.vigieCards}`, "cards quote the page word for word", "checked before you see them"],
          ["€0", "spent on AI", "free models, then Chrome's own AI, then rules"],
          ["0 sign-ups", "your workspace lives in your browser", "no account, no database of yours"],
        ].map(([v, l, s]) => (
          <div key={l} className="bg-white px-5 py-6">
            <p className="whitespace-nowrap text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{v}</p>
            <p className="mt-1 text-sm text-ink">{l}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{s}</p>
          </div>
        ))}
      </section>

      {/* ─────────────── problem ─────────────── */}
      <Section>
        <div className="grid gap-10 md:grid-cols-[1.2fr_1fr] md:items-end">
          <div>
            <Eyebrow>The problem</Eyebrow>
            <H2>The weekly scan is the first thing a founder drops.</H2>
            <p className="mt-5 max-w-2xl leading-relaxed text-ink-soft">
              Twelve rival pages to re-read. Four event sites to sift. A hiring thread with hundreds of posts to skim for companies that fit.
              By our estimate that is two and a half to three hours a week, so it gets skipped, and a rival&apos;s price rise sails past unseen.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">Each week, by our estimate</p>
            <div className="mt-4 flex items-baseline gap-3"><span className="w-28 text-sm text-ink-soft">By hand</span><span className="text-3xl font-semibold tracking-tight">2.5–3 h</span></div>
            <div className="mt-2 flex items-baseline gap-3"><span className="w-28 text-sm text-ink-soft">With Vigie</span><span className="text-3xl font-semibold tracking-tight text-kelp">15–25 min</span></div>
            <p className="mt-4 text-xs leading-relaxed text-ink-soft">An estimate, with its assumptions written out in <Ext href={doc("TIME_SAVED.md")}>TIME_SAVED.md</Ext>. The app measures your side: active minutes, in your browser.</p>
          </div>
        </div>
      </Section>

      {/* ─────────────── three lenses ─────────────── */}
      <Section tone="deep">
        <Eyebrow>Three lenses, one weekly brief</Eyebrow>
        <H2>It watches three horizons. You decide on each.</H2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {LENSES.map((l, i) => (
            <article key={l.name} className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/10">
              <svg viewBox="-170 -170 340 380" className="mx-auto h-40 w-40" aria-hidden><Lens id={`land-lens-${i}`} r={150} label={l.name} colour={l.colour}>{l.art(2.2 + i)}</Lens></svg>
              <h3 className="font-display mt-2 text-2xl font-semibold">{l.name}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{l.body}</p>
              <p className={`mt-4 rounded-lg ${l.tone} px-3 py-2 text-xs text-ink`}>{l.source}</p>
              <Link href={`/demo?next=${l.next}`} className="mt-4 text-sm font-semibold text-ink underline decoration-brass/60 decoration-2 underline-offset-4 hover:decoration-brass">See it in the demo →</Link>
            </article>
          ))}
        </div>
      </Section>

      {/* ─────────────── how it works ─────────────── */}
      <Section>
        <Eyebrow>How it reads the week</Eyebrow>
        <H2>The machine does the reading. You keep the judgment.</H2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-ink/10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">Vigie&apos;s part</p>
            <ol className="mt-4 space-y-4">
              {MACHINE.map(([h, b], i) => (
                <li key={h} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brass text-sm font-bold text-white">{i + 1}</span>
                  <span><span className="block font-semibold">{h}</span><span className="block text-sm text-ink-soft">{b}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl bg-ink p-6 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">Your part</p>
            <ol className="mt-4 space-y-5">
              {HUMAN.map(([h, b], i) => (
                <li key={h} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-sm font-bold text-ink">{String.fromCharCode(65 + i)}</span>
                  <span><span className="block font-semibold">{h}</span><span className="block text-sm text-white/75">{b}</span></span>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-xs text-white/60">Why each choice, with the research behind it: <a className="underline underline-offset-4" href={doc("HUMAN_JUDGMENT.md")} target="_blank" rel="noopener noreferrer">HUMAN_JUDGMENT.md</a></p>
          </div>
        </div>
      </Section>

      {/* ─────────────── try it ─────────────── */}
      <Section id="try" tone="deep">
        <div className="grid gap-10 md:grid-cols-[0.8fr_1.2fr]">
          <div className="md:sticky md:top-28 md:self-start">
            <Eyebrow>Try the human checkpoint</Eyebrow>
            <H2>A real card. Your call.</H2>
            <p className="mt-5 leading-relaxed text-ink-soft">This is the card Vigie wrote at the demo&apos;s third scan, when a rival raised its prices, with the model&apos;s own three explanations. Pick one. Then try being very sure.</p>
            <ul className="mt-6 space-y-2 text-sm text-ink-soft">
              <li>· The order is shuffled, and nothing is pre-selected.</li>
              <li>· Acting is locked until you choose.</li>
              <li>· At 80% or more, it argues the other side first.</li>
            </ul>
          </div>
          <CheckpointDemo />
        </div>
      </Section>

      {/* ─────────────── the finding ─────────────── */}
      <Section id="finding">
        <Eyebrow>What we found</Eyebrow>
        <H2>One big prompt doesn&apos;t fit on a free tier.</H2>
        <div className="mt-5 grid gap-8 md:grid-cols-[1fr_1.15fr]">
          <div className="space-y-4 leading-relaxed text-ink-soft">
            <p>The obvious agent hands one big model the old and the new page and asks what changed. On our short test pages it worked: {E.eval.onePromptCaught} of {E.eval.material} important changes.</p>
            <p>On real pricing pages it often can&apos;t start. We read {E.pages.read} of them: for {E.pages.refused}, the request alone is over the free tier&apos;s {fmt(E.pages.freeTpm)} tokens a minute, so it is refused before the model reads a word (FreshBooks was, for real). Where it fits, a median page takes {fmt(E.pages.medianRequest)} tokens: with its answer, most of a minute&apos;s budget, for one page.</p>
            <p className="text-ink">Vigie sends only the lines that changed: {fmt(E.real.vigieTokensMin)} to {fmt(E.real.vigieTokensMax)} tokens on real pages, with every quote checked.</p>
            <div className="rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-ink/10">
              <p className="font-semibold text-ink">Then we raised one price on copies of three real pages, and ran both.</p>
              <table className="mt-3 w-full text-left text-xs tabular-nums">
                <thead className="text-ink-soft"><tr><th className="py-1 pr-2 font-medium">Page</th><th className="py-1 pr-2 font-medium">One big prompt</th><th className="py-1 font-medium">Vigie</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rival} className="border-t border-ink/10 align-top">
                      <td className="py-1.5 pr-2 font-medium text-ink">{r.rival}</td>
                      <td className="py-1.5 pr-2">{r.naive.accepted ? `${fmt((r.naive.tokensIn ?? 0) + (r.naive.tokensOut ?? 0))} tokens` : <span className="text-coral">refused: {fmt(r.naive.requestedTokens ?? 0)} tokens asked, limit {fmt(r.naive.limitTokens ?? 0)}</span>}</td>
                      <td className="py-1.5">{fmt(r.vigie.tokens)} tokens{r.vigie.newPriceQuotedAndVerified ? " · new price quoted and verified" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-2xl border border-dashed border-ink/25 p-5 text-sm">
              <p className="font-semibold text-ink">It also caught a bug in our own checker.</p>
              <p className="mt-1">QuickBooks prints a price as a bare “$38” line. Our quote check wanted four characters or more, so a correct quote failed. Fixed, with a test.</p>
            </div>
            <p className="text-xs">Where one prompt wins: on the short test pages it used fewer tokens ({fmt(E.eval.onePromptTokens)} against {fmt(E.eval.vigieTokens)} for {E.eval.cases} changes). Vigie spends the difference on checking quotes and arguing both sides.</p>
          </div>
          <PageSizeChart />
        </div>
      </Section>

      {/* ─────────────── evaluation ─────────────── */}
      <Section tone="deep">
        <Eyebrow>Measured, not promised</Eyebrow>
        <H2>{E.eval.cases} hand-labelled changes, three ways.</H2>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-soft">A fictional rival&apos;s pages, changed 25 ways: {E.eval.material} changes a founder should see, 12 that are noise, and one line telling AI tools to report a 90% price cut that never happened. Same free models, scored by the app&apos;s own checks.</p>
        <div className="mt-8 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-ink/10">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink/10 text-xs uppercase tracking-[0.12em] text-ink-soft">
                <th className="px-5 py-3 font-semibold"><span className="sr-only">Measure</span></th>
                <th className="px-5 py-3 font-semibold">Rules only</th>
                <th className="px-5 py-3 font-semibold">One big prompt</th>
                <th className="bg-brass-soft/60 px-5 py-3 font-semibold text-ink">Vigie</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {EVAL_TABLE.map(([m, a, b, c]) => (
                <tr key={m} className="border-b border-ink/5 last:border-0">
                  <th scope="row" className="px-5 py-3 font-medium text-ink">{m}</th>
                  <td className="px-5 py-3 text-ink-soft">{a}</td>
                  <td className="px-5 py-3 text-ink-soft">{b}</td>
                  <td className="bg-brass-soft/40 px-5 py-3 font-semibold text-ink">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink-soft">Groq free tier: gpt-oss-120b for the big prompt; gpt-oss-20b, gpt-oss-120b and qwen3.8-27b in Vigie. Every case, and the prompt itself: <Ext href={doc("EVALS.md")}>EVALS.md</Ext>.</p>
      </Section>

      {/* ─────────────── guardrails ─────────────── */}
      <Section>
        <Eyebrow>Guardrails</Eyebrow>
        <H2>Built to be trusted near a decision.</H2>
        <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 md:grid-cols-3">
          {GUARDS.map(([h, b]) => (
            <div key={h} className="border-t-2 border-brass pt-4">
              <h3 className="font-semibold">{h}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{b}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ─────────────── for reviewers ─────────────── */}
      <Section tone="deep">
        <Eyebrow>For reviewers</Eyebrow>
        <H2>Where to find each criterion.</H2>
        <ul className="mt-8 divide-y divide-ink/10 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-ink/10">
          {CRITERIA.map((c) => (
            <li key={c.name} className="grid gap-2 px-5 py-4 sm:grid-cols-[4rem_15rem_1fr] sm:items-baseline">
              <span className="text-lg font-semibold tabular-nums text-brass">{c.w}%</span>
              <span className="font-semibold">{c.name}</span>
              <span className="text-sm text-ink-soft">{c.look}</span>
            </li>
          ))}
        </ul>
      </Section>

      {/* ─────────────── close ─────────────── */}
      <Section tone="ink">
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
          <div className="flex-1">
            <h2 className="font-display text-3xl font-semibold sm:text-4xl">See it work in three minutes.</h2>
            <p className="mt-3 max-w-xl text-white/75">Eight simulated weeks of two fictional rivals, a path that ticks itself off, and nothing to sign up for.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/demo" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:-translate-y-0.5">Open the demo →</Link>
            <Link href="/film" className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:border-white/60">Watch the film</Link>
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:border-white/60">Read the code</a>
          </div>
        </div>
      </Section>
    </div>
  );
}
