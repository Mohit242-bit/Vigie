"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { activeWorkspace } from "@/lib/db";
import { enterDemo, exitDemo } from "@/lib/demo";
import { AiPill } from "@/components/ai/AiPill";
import { Wordmark } from "@/components/brand/Mark";
import { useActiveTimeTracker } from "@/lib/useActiveTime";

const NAV = [["/", "Brief"], ["/rivals", "Rivals"], ["/opportunities", "Opportunities"], ["/customers", "Customers"], ["/log", "Decision log"], ["/settings", "Settings"], ["/about", "About"]] as const;
const REPO = "https://github.com/Mohit242-bit/Vigie";

/** Pages that draw their own full-window frame (the film player). */
const BARE = ["/film"];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (BARE.some((p) => path === p || path.startsWith(`${p}/`))) return <>{children}</>;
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
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3">
          <Link href="/" aria-label="Vigie, home" className="shrink-0"><Wordmark /></Link>
          <nav aria-label="Main" className="flex flex-wrap gap-x-4 text-sm">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={path === href ? "font-medium text-ink underline decoration-brass decoration-2 underline-offset-[6px]" : "text-ink-soft transition-colors hover:text-ink"}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AiPill />
            <button onClick={toggle} className="rounded-full border border-ink/15 bg-white px-3 py-1 text-xs font-medium text-ink shadow-sm transition hover:border-ink/30">
              {ws === "demo" ? "Demo workspace · switch to mine" : "Try the demo workspace"}
            </button>
          </div>
        </div>
        {ws === "demo" && <div className="border-t border-brass/20 bg-brass-soft px-4 py-1 text-center text-xs text-ink">Demo workspace: a fictional founder (CodePilot Labs). Nothing here is your data.</div>}
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      <footer className="border-t border-ink/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-6 text-xs text-ink-soft">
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
