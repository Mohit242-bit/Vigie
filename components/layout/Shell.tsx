"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { activeWorkspace, getDB } from "@/lib/db";
import { enterDemo, exitDemo } from "@/lib/demo";
import { AiPill } from "@/components/ai/AiPill";
import { Mark, Wordmark } from "@/components/brand/Mark";
import { Toaster } from "@/components/ui/toast";
import { useActiveTimeTracker } from "@/lib/useActiveTime";
import { useProfile } from "@/lib/useProfile";

const NAV = [["/welcome", "Home"], ["/", "Brief"], ["/rivals", "Rivals"], ["/opportunities", "Opportunities"], ["/customers", "Customers"], ["/log", "Decision log"], ["/settings", "Settings"], ["/about", "About"]] as const;
const REPO = "https://github.com/Mohit242-bit/Vigie";

/** The phone tab bar: the five places a founder goes each week, one thumb away. */
const TABS: { href: string; label: string; icon: React.ReactNode }[] = [
  { href: "/", label: "Brief", icon: <path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19z" /> },
  { href: "/rivals", label: "Rivals", icon: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.6" /><path d="m12 12 5.2-5.2" /></> },
  { href: "/opportunities", label: "Events", icon: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></> },
  { href: "/customers", label: "Customers", icon: <><circle cx="9.5" cy="9" r="3.2" /><path d="M3.8 19.2c.7-3 2.9-4.7 5.7-4.7s5 1.7 5.7 4.7M15.8 6a3 3 0 0 1 0 5.8M17.6 14.6c1.5.6 2.5 2.1 2.8 4.3" /></> },
  { href: "/log", label: "Log", icon: <><path d="M10 6.5h10M10 12h10M10 17.5h10" /><path d="m3.8 6.5 1.3 1.3 2.3-2.4M3.8 12l1.3 1.3 2.3-2.4M3.8 17.5l1.3 1.3 2.3-2.4" /></> },
];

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
    // Leaving the demo with no workspace of your own yet: the front door, where your website sets one up.
    const next = ws === "demo" && !(await getDB("live").profile.get("me")) ? "/start" : "/";
    window.location.href = next;
  }
  return (
    <div className="app-night min-h-screen bg-paper text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-ink/[0.08] bg-paper/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-x-5 px-4">
          <Link href="/" aria-label="Vigie, home" className="shrink-0"><Wordmark /></Link>
          <nav aria-label="Main" className="-mx-1 hidden gap-0.5 text-[13.5px] md:flex">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={`${href === "/welcome" ? "hidden lg:block " : ""}${path === href
                  ? "rounded-full bg-ink/[0.08] px-3 py-1.5 font-medium text-ink"
                  : "rounded-full px-3 py-1.5 text-ink-soft transition-colors duration-200 hover:bg-ink/[0.05] hover:text-ink"}`}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AiPill />
            <button onClick={toggle} className="rounded-full border border-ink/[0.13] bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink/30">
              <span className="md:hidden">{ws === "demo" ? "Use mine" : "Demo"}</span>
              <span className="hidden md:inline">{ws === "demo" ? "Demo workspace · switch to mine" : "Try the demo workspace"}</span>
            </button>
            <Link href="/settings" aria-label="Settings" className={`grid h-8 w-8 place-items-center rounded-full md:hidden ${path === "/settings" ? "bg-ink/[0.08] text-ink" : "text-ink-soft"}`}>
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
            </Link>
          </div>
        </div>
        {ws === "demo" && (
          <div className="border-t border-ink/[0.06] bg-brass-soft/80 px-4 py-1.5 text-center text-[12px] text-ink">
            <span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-brass-bright align-middle" />
            <span className="md:hidden">Demo: a fictional founder.</span>
            <span className="hidden md:inline">Demo workspace: a fictional founder (CodePilot Labs). Nothing here is your data.</span>
            <Link href="/start" className="ml-2 font-medium underline underline-offset-4 hover:text-ink" data-testid="demo-exit">Scan your own market →</Link>
          </div>
        )}
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 pb-14 pt-8 md:pb-12 md:pt-10">{children}</main>
      <footer className="border-t border-ink/[0.08] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-xs text-ink-soft">
          <Mark size={20} className="shrink-0 text-ink" />
          <p className="max-w-xl">Vigie never sends or posts anything for you. Explanations are hypotheses, not facts. Your data stays in this browser.</p>
          <nav aria-label="More" className="ml-auto flex flex-wrap gap-x-4 gap-y-1">
            <Link className="underline-offset-4 hover:text-ink hover:underline md:hidden" href="/about">About</Link>
            <Link className="underline-offset-4 hover:text-ink hover:underline" href="/proof">Storm drill</Link>
            <Link className="underline-offset-4 hover:text-ink hover:underline" href="/welcome">Home (the story)</Link>
            <Link className="underline-offset-4 hover:text-ink hover:underline" href="/film">The film</Link>
            <a className="underline-offset-4 hover:text-ink hover:underline" href={`${REPO}/blob/main/docs/EVALS.md`} target="_blank" rel="noopener noreferrer">Evaluation</a>
            <a className="underline-offset-4 hover:text-ink hover:underline" href={REPO} target="_blank" rel="noopener noreferrer">Source code</a>
          </nav>
        </div>
      </footer>
      <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/[0.08] bg-paper/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map((t) => {
            const on = path === t.href;
            return (
              <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-1 pb-2 pt-2.5 text-[10.5px] font-medium transition-colors ${on ? "text-ink" : "text-ink-soft"}`}>
                <svg viewBox="0 0 24 24" className={`h-[22px] w-[22px] ${on ? "text-brass-bright" : ""}`} fill="none" stroke="currentColor" strokeWidth={on ? 1.9 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{t.icon}</svg>
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <Toaster />
    </div>
  );
}
