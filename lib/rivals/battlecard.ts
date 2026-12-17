// A rival on one page: what it charges today (each price from a line on its page), what it shipped,
// whether it is hiring, the founder's calls about it and the tripwires still watching it.
// Built only from what Vigie stored: no AI call, nothing that is not on the rival's own pages.
import { extractPricePoints, POST_RE, PRE_RE } from "@/lib/engine/prices";
import { signalsText } from "./pipeline";
import type { Belief, Change, Decision, PricePoint, Rival, Snapshot, Source, Tripwire } from "@/lib/types";

export interface Battlecard {
  rival: Rival;
  pages: { type: Source["type"]; url: string; ok: boolean; board: boolean }[];
  prices: { plan: string; price: string; line: string }[];
  pricesAt?: string;
  shipped: { date: string; text: string }[];
  roles?: number;
  calls: { decided: number; settled: number; held: number };
  tripwires: { text: string; until: string }[];
}

const SYM: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", INR: "₹" };

/** "$25/mo per seat", "free", "custom pricing". */
export function priceText(p: PricePoint): string {
  if (p.amount < 0) return "custom pricing";
  if (p.amount === 0) return "free";
  const sym = SYM[p.currency];
  const amount = `${sym ?? ""}${p.amount}${sym ? "" : " " + p.currency}`;
  return `${amount}${p.period === "month" ? "/mo" : p.period === "year" ? "/yr" : ""}${p.perSeat ? " per seat" : ""}`;
}

const plain = (s: string) => s.replace(/\s+/g, " ").trim();
/** "Custom", "Contact sales", "Let's talk": a price on request. "Custom forms" or "Customer requests" is a feature, not a price. */
const ON_REQUEST = /^(custom|custom pricing|custom price|contact( us| sales)?|talk to (us|sales)|let'?s talk|get a quote|request a quote|sur devis)$/i;
/** Badge words a pricing card prints next to the plan's name. */
const BADGE = /\s+(recommended|most popular|popular|best value|best deal|new|recommandé|populaire|le plus populaire)$/i;

/** The page's prices, one per plan, in page order. Unlabelled prices only when nothing is labelled. */
export function pricesToday(lines: string[], max = 6): Battlecard["prices"] {
  const pts = extractPricePoints(lines).filter((p) => p.amount >= 0 || ON_REQUEST.test(plain(p.rawLine)));
  const labelled = pts.filter((p) => p.plan !== "(unlabelled)");
  const seen = new Set<string>();
  const out: Battlecard["prices"] = [];
  let onRequest = 0;
  for (const p of labelled.length ? labelled : pts) {
    if (plain(p.rawLine).length > 100) continue; // prose (an FAQ answer, an add-on sentence), not a price on a plan card
    const name = p.plan === "(unlabelled)" ? "Price" : p.plan.replace(BADGE, "").replace(/\s+(from|starting at|starts at|à partir de|dès)$/i, "");
    if (/\?|^(is|are|do|does|can|how|what|why|when|which|est-ce)\b/i.test(name)) continue; // a question from the FAQ
    const key = name.toLowerCase();
    if (seen.has(key) || (p.amount < 0 && onRequest++ > 0)) continue; // one "price on request" plan is enough
    seen.add(key);
    // A line with two amounts ("108 € HT pour un an, ou 12 € HT par mois") is shown as the page says it, not guessed.
    const amounts = (p.rawLine.match(new RegExp(PRE_RE.source, "gi"))?.length ?? 0) + (p.rawLine.match(new RegExp(POST_RE.source, "gi"))?.length ?? 0);
    out.push({ plan: name.charAt(0).toUpperCase() + name.slice(1), price: amounts > 1 ? "" : priceText(p), line: plain(p.rawLine).slice(0, 160) });
    if (out.length >= max) break;
  }
  return out;
}

export interface BattlecardInput {
  rival: Rival; sources: Source[]; latest: Map<string, Snapshot>;
  changes: Change[]; decisions: Pick<Decision, "itemId" | "choice">[]; beliefs: Belief[]; tripwires: Tripwire[];
}

export function buildBattlecard(i: BattlecardInput): Battlecard {
  const mine = i.sources.filter((s) => s.rivalId === i.rival.id);
  const pricing = mine.find((s) => s.type === "pricing");
  const pSnap = pricing ? i.latest.get(pricing.id) : undefined;
  const jobs = mine.find((s) => s.type === "jobs" && s.ats);
  const jSnap = jobs ? i.latest.get(jobs.id) : undefined;
  const changes = i.changes.filter((c) => c.rivalId === i.rival.id && c.status !== "rule_rejected" && c.status !== "ai_rejected");
  const shipped: Battlecard["shipped"] = [];
  for (const c of [...changes].sort((a, b) => b.toAt.localeCompare(a.toAt))) {
    if (c.basis === "dated_entries" && c.entries?.length) for (const e of c.entries) shipped.push({ date: e.date, text: e.title || "an update" });
    else shipped.push({ date: c.toAt.slice(0, 10), text: c.analysis?.summary ?? (signalsText(c) || `${c.sourceType} page changed`) });
  }
  const ids = new Set(changes.map((c) => c.id));
  const beliefs = i.beliefs.filter((b) => ids.has(b.changeId));
  const settled = beliefs.filter((b) => b.outcome != null);
  return {
    rival: i.rival,
    pages: mine.map((s) => ({ type: s.type, url: s.url, ok: s.status === "ok", board: !!s.ats })),
    prices: pSnap ? pricesToday(pSnap.lines) : [],
    pricesAt: pSnap?.fetchedAt,
    shipped: shipped.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    roles: jSnap ? jSnap.lines.length : undefined,
    calls: { decided: i.decisions.filter((d) => ids.has(d.itemId)).length, settled: settled.length, held: settled.filter((b) => b.outcome === 1).length },
    tripwires: i.tripwires
      .filter((t) => t.rivalId === i.rival.id && t.status === "armed" && t.type !== "manual")
      .map((t) => ({ text: t.description, until: new Date(Date.parse(t.createdAt) + t.windowDays * 86_400_000).toISOString().slice(0, 10) }))
      .slice(0, 3),
  };
}

/** The card as Markdown, to paste into a doc, a deck or a sales note. */
export function battlecardMarkdown(b: Battlecard): string {
  const out = [`# ${b.rival.name} (${b.rival.domain})`, ""];
  if (b.prices.length) {
    out.push(`## Prices${b.pricesAt ? ` on ${b.pricesAt.slice(0, 10)}` : ""}`, "");
    for (const p of b.prices) out.push(`- **${p.plan}**${p.price ? `: ${p.price}` : ""}. On the page: "${p.line}"`);
    out.push("");
  }
  if (b.shipped.length) {
    out.push("## Recent moves", "");
    for (const s of b.shipped) out.push(`- ${s.date}: ${s.text}`);
    out.push("");
  }
  if (b.roles != null) out.push(`## Hiring`, "", `- ${b.roles} open roles on its job board`, "");
  if (b.tripwires.length) {
    out.push("## Watching for", "");
    for (const t of b.tripwires) out.push(`- ${t.text} (until ${t.until})`);
    out.push("");
  }
  out.push(`Your calls on ${b.rival.name}: ${b.calls.decided} decided, ${b.calls.settled} settled${b.calls.settled ? `, ${b.calls.held} held up` : ""}.`, "", "Made with Vigie. Prices and moves are read from the rival's public pages; explanations are hypotheses, not facts.");
  return out.join("\n");
}
