"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { activeWorkspace } from "@/lib/db";
import { enterDemo, exitDemo } from "@/lib/demo";
import { AiPill } from "@/components/ai/AiPill";
import { useActiveTimeTracker } from "@/lib/useActiveTime";

const NAV = [["/", "Brief"], ["/rivals", "Rivals"], ["/opportunities", "Opportunities"], ["/customers", "Customers"], ["/log", "Decision log"], ["/settings", "Settings"], ["/about", "About"]] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const ws = useSyncExternalStore(() => () => {}, activeWorkspace, () => "live" as const);
  useActiveTimeTracker();
  async function toggle() {
    if (ws === "live") await enterDemo(); else await exitDemo();
    window.location.href = "/";
  }
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3">
          <Link href="/" className="text-lg font-semibold tracking-tight">Vigie</Link>
          <nav className="flex flex-wrap gap-x-4 text-sm">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className={path === href ? "font-medium text-stone-900 underline underline-offset-4" : "text-stone-500 hover:text-stone-900"}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <AiPill />
            <button onClick={toggle} className="rounded border border-stone-300 px-2 py-1 text-xs hover:bg-stone-100">
              {ws === "demo" ? "Demo workspace · switch to mine" : "Try the demo workspace"}
            </button>
          </div>
        </div>
        {ws === "demo" && <div className="bg-amber-50 px-4 py-1 text-center text-xs text-amber-900">Demo workspace: a fictional founder (CodePilot Labs). Nothing here is your data.</div>}
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-xs text-stone-500">Vigie never sends or posts anything for you. Explanations are hypotheses, not facts. Your data stays in this browser.</footer>
    </div>
  );
}
