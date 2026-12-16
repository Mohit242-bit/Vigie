"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { activeWorkspace } from "@/lib/db";
import { enterDemo, exitDemo } from "@/lib/demo";
import { AiPill } from "@/components/ai/AiPill";
import { Mark, Wordmark } from "@/components/brand/Mark";
import { useActiveTimeTracker } from "@/lib/useActiveTime";
import { useProfile } from "@/lib/useProfile";

const NAV = [["/", "Brief"], ["/rivals", "Rivals"], ["/opportunities", "Opportunities"], ["/customers", "Customers"], ["/log", "Decision log"], ["/settings", "Settings"], ["/about", "About"]] as const;
const REPO = "https://github.com/Mohit242-bit/Vigie";

/** Pages that draw their own full-window frame: the film player, and the story page with its own header. */
const BARE = ["/film", "/welcome"];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const profile = useProfile();
  if (BARE.some((p) => path === p || path.startsWith(`${p}/`))) return <>{children}</>;
  // The home page is the story page until a workspace exists (and renders nothing while that is being read).
  if (path === "/" && !profile) return <>{children}</>;
  return <Framed path={path}>{children}</Framed>;
}

function Framed({ path, children }: { path: string; children: React.ReactNode }) {
  const ws = useSyncExternalStore(() => () => {}, activeWorkspace, () => "live" as const);
  useActiveTimeTracker();
  async function toggle() {
    if (ws === "live") await enterDemo(); else await exitDemo();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload opens the other workspace's database
    window.location.href = "/";
  }
  return (
    <div className="min-h-screen bg-paper text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-ink/[0.08] bg-paper/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-2.5">
          <Link href="/" aria-label="Vigie, home" className="shrink-0 py-1"><Wordmark /></Link>
          <nav aria-label="Main" className="-mx-1 flex flex-wrap gap-0.5 text-[13.5px]">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={path === href
                  ? "rounded-full bg-ink/[0.07] px-3 py-1.5 font-medium text-ink"
                  : "rounded-full px-3 py-1.5 text-ink-soft transition-colors duration-200 hover:bg-ink/[0.04] hover:text-ink"}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AiPill />
            <button onClick={toggle} className="rounded-full border border-ink/[0.12] bg-white px-3.5 py-1.5 text-xs font-medium text-ink shadow-[0_1px_1px_rgba(18,23,28,0.04)] transition-colors hover:border-ink/25">
              {ws === "demo" ? "Demo workspace · switch to mine" : "Try the demo workspace"}
            </button>
          </div>
        </div>
        {ws === "demo" && (
          <div className="border-t border-ink/[0.06] bg-brass-soft/70 px-4 py-1.5 text-center text-[12px] text-ink">
            <span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-brass-bright align-middle" />
            Demo workspace: a fictional founder (CodePilot Labs). Nothing here is your data.
          </div>
        )}
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      <footer className="border-t border-ink/[0.08]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-xs text-ink-soft">
          <Mark size={20} className="shrink-0 text-ink" />
          <p className="max-w-xl">Vigie never sends or posts anything for you. Explanations are hypotheses, not facts. Your data stays in this browser.</p>
          <nav aria-label="More" className="ml-auto flex flex-wrap gap-x-4 gap-y-1">
            <Link className="underline-offset-4 hover:text-ink hover:underline" href="/welcome">The story</Link>
            <Link className="underline-offset-4 hover:text-ink hover:underline" href="/film">The film</Link>
            <a className="underline-offset-4 hover:text-ink hover:underline" href={`${REPO}/blob/main/docs/EVALS.md`} target="_blank" rel="noopener noreferrer">Evaluation</a>
            <a className="underline-offset-4 hover:text-ink hover:underline" href={REPO} target="_blank" rel="noopener noreferrer">Source code</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
