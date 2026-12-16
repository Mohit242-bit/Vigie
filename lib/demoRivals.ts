// The demo workspace's rivals: two FICTIONAL companies whose pages change week by week on a simulated calendar.
// It is deterministic and offline (nothing is fetched), which makes the demo repeatable, free of AI quota (answers are pre-baked, see
// data/demo/llm-cache.json) and short: eight clicks on "Run weekly scan" play eight weeks. Three tripwires fire along the way, so three
// of the founder's calls get settled and the calibration meter has something to show.
// Names, prices and pages are invented. The `.example` domains are reserved and never resolve.
import type { Rival, Source } from "@/lib/types";

/** Monday 5 October 2026, 09:00 UTC: simulated week 0. */
export const DEMO_START = Date.UTC(2026, 9, 5, 9, 0, 0);
export const DEMO_WEEKS = 8;
export const demoWeekIso = (i: number) => new Date(DEMO_START + i * 7 * 86_400_000).toISOString();
export const isDemoUrl = (u: string) => u.startsWith("demo://");

export const DEMO_RIVALS: Rival[] = [
  { id: "rv_demo_brightloom", name: "Brightloom Code", domain: "brightloom-code.example", notes: "Fictional AI coding assistant (demo)." },
  { id: "rv_demo_quillstone", name: "Quillstone Review", domain: "quillstone-review.example", notes: "Fictional AI code-review tool (demo)." },
];
const src = (id: string, rivalId: string, type: Source["type"], path: string): Source => ({ id, rivalId, type, url: `demo://${path}`, engine: "builtin", enabled: true, status: "ok" });
export const DEMO_SOURCES: Source[] = [
  src("src_demo_bl_pricing", "rv_demo_brightloom", "pricing", "brightloom-code/pricing"),
  src("src_demo_bl_changelog", "rv_demo_brightloom", "changelog", "brightloom-code/changelog"),
  src("src_demo_qs_pricing", "rv_demo_quillstone", "pricing", "quillstone-review/pricing"),
  src("src_demo_qs_home", "rv_demo_quillstone", "homepage", "quillstone-review/home"),
];

// Week 1: a launch note (and a counter that only changes digits). Week 2: price rise. Week 3: the other rival cuts its price and adds a trial.
// Week 4: Brightloom adds a Business plan (a plan appears: fires the "new plan" tripwires armed by the week-2 price rise).
// Week 5: quiet. Week 6: Brightloom's changelog adds a public API, integrations and enterprise audit-log export (fires the enterprise
// tripwire armed by the week-4 Business plan). Week 7: Quillstone adds a Scale plan and doubles its free trial to 30 days (fires the
// trial tripwire armed by the week-3 price cut).
// The tripwires are written by the models when the demo is baked (data/demo/llm-cache.json), so this story is built to trip the kinds
// they usually write: a plan appears, enterprise or API language, trial language. tests/demo-baked-real.test.ts fails if a re-bake breaks
// the payoffs; `npm run bake:demo -- --force` draws a fresh set. Careful with wording: the founder's ICP terms (ai, devtools, saas,
// github, fintech) and each rival's other tripwire patterns must not appear in the new lines, or two competing explanations would be
// backed at once. tests/demo-story.test.ts guards this.
const brightloomPricing = (w: number): string[] => [
  "Pricing", "Simple plans for every team", `Trusted by ${w >= 1 ? "12,950" : "12,400"} teams worldwide`,
  "Hobby", "Free", "For side projects and learning",
  "Pro", `$${w >= 2 ? 25 : 20} /month`, "Everything in Hobby, plus unlimited completions and the PR review agent",
  "Teams", `$${w >= 2 ? 48 : 40} /month per user`, "Everything in Pro, plus shared rules, admin controls and usage analytics",
  ...(w >= 4 ? ["Business", "$60 /month per user", "Everything in Teams, plus SSO, SAML and a SOC 2 report"] : []),
  "Enterprise", "Contact sales", "Custom contracts, security review and dedicated support",
  ...(w >= 2 ? ["Annual billing saves 15%"] : []),
];
const brightloomChangelog = (w: number): string[] => [
  "Changelog",
  ...(w >= 6 ? ["Nov 12: A public API and Jira, GitLab and Linear integrations are now available on every plan, with audit-log export for enterprise teams."] : []),
  ...(w >= 3 ? ["Oct 22: Improved dark mode contrast in the sidebar"] : []),
  ...(w >= 1 ? ["Oct 8: Launched the PR review agent (beta). It reads every pull request, flags risky changes and suggests tests. Available on Pro and Teams plans."] : []),
  "Oct 1: Faster completions in large repositories",
  "Sep 20: Improved Python type inference",
];
const quillstonePricing = (w: number): string[] => [
  "Pricing", "Review every pull request",
  "Starter", "Free", "For open-source projects",
  "Pro", `$${w >= 3 ? 12 : 18} /month per user`, "Everything in Starter, plus private repositories and test suggestions",
  ...(w >= 3 ? [`${w >= 7 ? 30 : 14}-day free trial, no credit card required`] : []),
  "Team", "$30 /month per user", "Everything in Pro, plus review analytics and audit history",
  ...(w >= 7 ? ["Scale", "$45 /month per user", "Everything in Team, plus priority support and longer audit history"] : []),
  "Enterprise", "Contact sales",
];
const quillstoneHome = (): string[] => [
  "Quillstone Review", "AI code review for fast-moving teams",
  "Catch bugs, risky changes and missing tests before they ship", "Works with GitHub and GitLab", "Start free",
];

const PAGES: Record<string, (week: number) => string[]> = {
  "demo://brightloom-code/pricing": brightloomPricing,
  "demo://brightloom-code/changelog": brightloomChangelog,
  "demo://quillstone-review/pricing": quillstonePricing,
  "demo://quillstone-review/home": quillstoneHome,
};
/** The extracted text lines of a demo page in a simulated week (clamped to the last week). */
export function demoLines(url: string, week: number): string[] | null {
  const page = PAGES[url];
  return page ? page(Math.max(0, Math.min(week, DEMO_WEEKS - 1))) : null;
}
