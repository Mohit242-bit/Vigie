"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useRivalPicture } from "@/lib/rivals/useRivalPicture";
import { useCustomerMatches } from "@/lib/customers/useMatches";
import { eventsAround, pitchTag } from "@/lib/opportunities/nearby";
import type { FounderProfile, Opportunity } from "@/lib/types";

const day = (iso?: string) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");

function Tile({ testid, href, kicker, n, label, sub, cta, children }: { testid: string; href: string; kicker: string; n: number | null; label: string; sub?: string; cta: string; children: ReactNode }) {
  return (
    <Link href={href} data-testid={testid} className="group flex min-w-0 flex-col rounded-2xl border border-ink/[0.08] bg-white p-4 transition-colors hover:border-ink/20 sm:p-5">
      <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-soft">{kicker}</span>
      <span className="mt-2 flex items-baseline gap-2.5">
        <span className="font-display text-[2.5rem] leading-none tabular-nums text-ink">{n ?? "…"}</span>
        <span className="text-[13px] leading-snug text-ink-soft">{label}</span>
      </span>
      {sub && <span className="mt-1.5 block text-[12.5px] leading-snug text-ink-soft">{sub}</span>}
      <ul className="mt-3 space-y-2 border-t border-ink/[0.07] pt-3 text-[13px] leading-snug text-ink-soft">{children}</ul>
      <span className="mt-auto pt-3 text-[13px] text-ink-soft transition-colors group-hover:text-ink">{cta} <span aria-hidden>→</span></span>
    </Link>
  );
}

const Tag = ({ o }: { o: Opportunity }) => {
  const t = pitchTag(o);
  return t ? <span className={`ml-1.5 rounded-full px-1.5 py-px font-mono text-[10.5px] ${t === "pitch" ? "bg-brass-bright/15 text-brass-bright" : "bg-ink/[0.07] text-ink"}`}>{t === "pitch" ? "pitch" : "founders"}</span> : null;
};

/**
 * The first look at the founder's market, results first: what rivals shipped this month, events near them worth their time,
 * and companies hiring now that fit their customer. Each number opens the page with the detail.
 */
export function MarketToday({ profile, ranked, first }: { profile: FounderProfile; ranked: Opportunity[] | null; first: string | null }) {
  const rp = useRivalPicture();
  const cm = useCustomerMatches();
  const ev = ranked ? eventsAround(ranked, profile) : null;
  const prices = rp?.cards.reduce((n, c) => n + c.prices.filter((p) => p.price).length, 0) ?? 0;
  const roles = rp?.cards.reduce((n, c) => n + (c.roles ?? 0), 0) ?? 0;
  const city = profile.home.city;
  return (
    <section data-testid="market-today" aria-labelledby="market-today-h" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="market-today-h" className="font-display text-[1.75rem] leading-none text-ink">Your market today</h2>
        <p className="text-[12.5px] text-ink-soft">{first && /^\d{1,4}$/.test(first) ? `First scan done in ${first} s. ` : ""}Re-read every week: only what changed comes back.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Tile testid="mt-rivals" href="/rivals" kicker="Rivals" n={rp ? rp.moves.length : null} label={rp?.moves.length === 1 ? "move in the last 30 days" : "moves in the last 30 days"}
          sub={rp ? `${rp.cards.length} watched${prices ? ` · ${prices} prices on file` : ""}${roles ? ` · ${roles} open roles` : ""}` : undefined} cta={rp?.cards.length ? "Rival cards" : "Add rivals"}>
          {rp?.moves.slice(0, 3).map((m, i) => (
            <li key={i} className="flex gap-2"><span className="w-12 shrink-0 font-mono text-[11.5px] tabular-nums">{day(m.date)}</span><span className="min-w-0"><span className="text-ink">{m.rival}</span> · {m.text}</span></li>
          ))}
          {rp && !rp.moves.length && <li>{rp.cards.length ? "Nothing dated this month. Their prices are on file; changes show from next week." : "No rivals yet."}</li>}
        </Tile>
        <Tile testid="mt-events" href="/opportunities" kicker="Events" n={ev ? ev.forYou.length : null} label={`for you near ${city}, next 30 days`}
          sub={ev ? `${ev.pitch.length} to pitch or meet investors · ${ev.online.length} online` : undefined} cta="All events">
          {ev?.top.map((o) => (
            <li key={o.id} className="flex gap-2"><span className="w-12 shrink-0 font-mono text-[11.5px] tabular-nums">{day(o.startAt ?? o.deadlineAt)}</span>
              <span className="min-w-0"><span className="text-ink">{o.title}</span><Tag o={o} /> <span className="whitespace-nowrap">· {o.mode === "online" ? "online" : o.score?.distanceKm != null ? `${o.score.distanceKm} km` : o.city ?? "in person"}</span></span></li>
          ))}
          {ev && !ev.top.length && <li>No events found for the next 30 days.</li>}
          {!ev && <li>Looking for events…</li>}
        </Tile>
        <Tile testid="mt-customers" href="/customers" kicker="Customers" n={cm.matches ? cm.matches.length : null} label="companies hiring now that fit your customer"
          sub={cm.read ? `Out of ${cm.read} in ${cm.title || "this month's Hacker News hiring thread"}` : undefined} cta="See why they fit">
          {cm.matches?.slice(0, 3).map((a) => (
            <li key={a.id} className="min-w-0"><span className="text-ink">{a.company}</span> · {[...new Set(a.matches.map((m) => cm.label(m.attributeKey)))].slice(0, 2).join(", ")}</li>
          ))}
          {cm.matches && !cm.matches.length && <li>None fit yet. Your checklist is on the Customers page.</li>}
          {cm.loading && <li>Reading this month&apos;s hiring posts…</li>}
          {cm.error && <li>Couldn&apos;t reach Hacker News just now.</li>}
        </Tile>
      </div>
    </section>
  );
}
