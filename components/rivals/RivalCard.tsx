"use client";
import { battlecardMarkdown, type Battlecard } from "@/lib/rivals/battlecard";
import { toast } from "@/components/ui/toast";

const day = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const PAGE: Record<string, string> = { pricing: "pricing", changelog: "changelog", blog: "blog", jobs: "careers page", homepage: "home page", custom: "page" };

/** One rival on one card: prices today (each from a line on its page), recent moves, hiring, your calls, open tripwires. */
export function RivalCard({ b }: { b: Battlecard }) {
  async function copy() {
    try { await navigator.clipboard.writeText(battlecardMarkdown(b)); toast(`${b.rival.name}'s card is copied as Markdown.`); }
    catch { toast("Your browser blocked the clipboard. Try again from a normal window."); }
  }
  const demo = b.rival.domain.endsWith(".example");
  return (
    <article className="flex flex-col rounded-2xl border border-ink/[0.08] bg-white p-5" data-testid="rival-card">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] font-medium text-ink">{b.rival.name}</h3>
          {demo ? <p className="font-mono text-[11.5px] text-ink-soft">{b.rival.domain} · fictional</p>
            : <a href={`https://${b.rival.domain}`} target="_blank" rel="noopener noreferrer" className="font-mono text-[11.5px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">{b.rival.domain} ↗</a>}
        </div>
        <button onClick={copy} className="shrink-0 rounded-full border border-ink/[0.13] px-3 py-1 text-[12px] font-medium text-ink transition-colors hover:border-ink/30">Copy as Markdown</button>
      </header>

      <section className="mt-4">
        <h4 className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-soft">Prices{b.pricesAt ? ` · read ${day(b.pricesAt)}` : ""}</h4>
        {b.prices.length ? (
          <ul className="mt-2 space-y-1.5">
            {b.prices.map((p) => (
              <li key={p.plan + p.price} className="text-[13.5px] leading-snug">
                <span className="font-medium text-ink">{p.plan}</span>{p.price && p.price.toLowerCase() !== p.plan.toLowerCase() && <span className="text-ink"> {p.price}</span>}
                <span className="block truncate font-mono text-[11px] text-ink-soft" title={p.line}>“{p.line}”</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[13px] text-ink-soft">{b.pages.some((p) => p.type === "pricing") ? "No readable prices on its pricing page yet (some pages need a full browser)." : "No pricing page found."}</p>}
      </section>

      <section className="mt-4">
        <h4 className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-soft">Recent moves</h4>
        {b.shipped.length ? (
          <ul className="mt-2 space-y-1">
            {b.shipped.map((s, k) => <li key={k} className="text-[13.5px] leading-snug text-ink"><span className="mr-2 font-mono text-[11.5px] text-ink-soft">{day(s.date)}</span>{s.text}</li>)}
          </ul>
        ) : <p className="mt-2 text-[13px] text-ink-soft">Nothing yet. Moves show up here after a scan.</p>}
      </section>

      <div className="mt-auto pt-4">
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-ink/[0.07] pt-3 text-[12.5px] text-ink-soft">
          {b.roles != null && <span><b className="font-medium text-ink">{b.roles}</b> open roles</span>}
          <span><b className="font-medium text-ink">{b.calls.decided}</b> {b.calls.decided === 1 ? "call" : "calls"}{b.calls.settled ? `, ${b.calls.held} of ${b.calls.settled} held up` : ""}</span>
          <span><b className="font-medium text-ink">{b.tripwires.length}</b> {b.tripwires.length === 1 ? "tripwire" : "tripwires"} armed</span>
        </p>
        <p className="mt-2 text-[12px] text-ink-soft">Watching: {b.pages.map((p) => `${p.board ? "job board" : PAGE[p.type] ?? p.type}${p.ok ? "" : " (unreadable)"}`).join(" · ")}</p>
      </div>
    </article>
  );
}
