import Link from "next/link";
import { Mark, Wordmark } from "@/components/brand/Mark";

export const REPO = "https://github.com/Mohit242-bit/Vigie";
export const doc = (f: string) => `${REPO}/blob/main/docs/${f}`;

const NAV: [string, string][] = [["#app", "The app"], ["#how", "How it works"], ["#try", "Try it"], ["#evidence", "Evidence"], ["#guardrails", "Guardrails"]];

function GitHub({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header fixed inset-x-0 top-0 z-50">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-bone focus:px-3 focus:py-2 focus:text-sm focus:text-night">Skip to content</a>
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-8 px-6 sm:px-10">
        <Link href="/welcome" aria-label="Vigie, the story" className="shrink-0"><Wordmark tone="bone" /></Link>
        <nav aria-label="Sections" className="hidden items-center gap-7 md:flex">
          {NAV.map(([href, label]) => <a key={href} href={href} className="text-[13.5px] text-bone-2 transition-colors hover:text-bone">{label}</a>)}
          <a href={`${REPO}/tree/main/docs`} target="_blank" rel="noopener noreferrer" className="text-[13.5px] text-bone-2 transition-colors hover:text-bone">Docs</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <a href={REPO} target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub" className="hidden h-9 w-9 place-items-center rounded-full text-bone-2 transition-colors hover:bg-white/[0.06] hover:text-bone sm:grid"><GitHub className="h-[18px] w-[18px]" /></a>
          <Link href="/demo" className="inline-flex h-9 items-center rounded-full border border-white/15 bg-white/[0.04] px-4 text-[13.5px] font-medium text-bone backdrop-blur transition-colors hover:border-white/30 hover:bg-white/[0.08]">Open the demo</Link>
        </div>
      </div>
    </header>
  );
}

const COLS: { title: string; links: [string, string, boolean?][] }[] = [
  { title: "Product", links: [["/demo", "The demo (eight weeks)"], ["/start", "Scan your own market"], ["/film", "The illustrated film"], ["/about", "About"]] },
  { title: "Evidence", links: [[doc("EVALS.md"), "Evaluation", true], [doc("RELIABILITY.md"), "Reliability", true], [doc("TIME_SAVED.md"), "Time saved", true], [doc("AI_DISCLOSURE.md"), "AI disclosure", true]] },
  { title: "Judgment", links: [[doc("HUMAN_JUDGMENT.md"), "Human judgment", true], [doc("RESPONSIBLE_AI.md"), "Responsible AI", true], [`${REPO}#readme`, "README", true], [REPO, "Source code", true]] },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] bg-night">
      <div className="mx-auto max-w-[1240px] px-6 pb-10 pt-20 sm:px-10">
        <div className="grid gap-12 md:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div>
            <Mark size={30} className="text-bone" />
            <p className="mt-5 max-w-xs text-[14px] leading-[1.7] text-bone-2">Vigie never sends or posts anything for you. Explanations are hypotheses, not facts. Your data stays in this browser.</p>
          </div>
          {COLS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-bone-3">{c.title}</p>
              <ul className="mt-4 space-y-2.5">
                {c.links.map(([href, label, ext]) => (
                  <li key={label}>
                    {ext
                      ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-[14px] text-bone-2 transition-colors hover:text-bone">{label}</a>
                      : <Link href={href} className="text-[14px] text-bone-2 transition-colors hover:text-bone">{label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-16 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/[0.07] pt-6 font-mono text-[10.5px] uppercase tracking-[0.16em] text-bone-3">
          <span>MIT licence</span>
          <span>Free models only</span>
          <span>No account, no tracking</span>
          <span className="ml-auto">AI Agents for Founders · HETIC 2026</span>
        </div>
      </div>
      <p aria-hidden className="font-display pointer-events-none -mb-[0.24em] select-none text-center text-[clamp(8rem,31vw,30rem)] leading-[0.8] tracking-[-0.04em] text-transparent [-webkit-text-stroke:1px_rgba(236,231,222,0.09)]">Vigie</p>
    </footer>
  );
}
