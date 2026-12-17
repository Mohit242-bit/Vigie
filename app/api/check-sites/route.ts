import { z } from "zod";
import { safeFetch } from "@/lib/engine/fetch.server";
import { siteMeta } from "@/lib/start/profileGuess";
import { nameKey, nameMatches, movedAway, fallbackDomains, sameTrade } from "@/lib/start/rivalMatch";
import { clientIp, jsonError, rateLimit, cleanDomain } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({
  own: z.string().max(200).optional(),
  tlds: z.array(z.string().regex(/^[a-z]{2,6}(\.[a-z]{2})?$/)).max(3).optional(),
  context: z.string().max(600).optional(),
  sites: z.array(z.object({ name: z.string().min(1).max(80), website: z.string().min(3).max(200), overlap: z.string().max(200).optional() })).min(1).max(6),
});
interface Checked { ok: boolean; domain: string; title: string; text: string; reason?: string }

async function check(name: string, domain: string): Promise<Checked> {
  const r = await safeFetch(`https://${domain}/`, { respectRobots: true, maxBytes: 1_500_000, timeoutMs: 7_000 });
  if (!r.ok) return { ok: false, domain, title: "", text: "", reason: r.error ?? `http_${r.status}` };
  const meta = siteMeta(r.body);
  const finalDomain = cleanDomain(r.finalUrl) ?? domain; // notion.so answers as notion.com
  const title = (meta.title || meta.siteName).slice(0, 90);
  const text = `${meta.title} ${meta.siteName} ${meta.h1} ${meta.description}`;
  if (movedAway(name, domain, finalDomain)) return { ok: false, domain: finalDomain, title, text, reason: "now_part_of_another_site" };
  return { ok: nameMatches(name, meta), domain: finalDomain, title, text, reason: nameMatches(name, meta) ? undefined : "name_not_on_site" };
}

/**
 * Checks the rivals a model suggested before the founder sees them. Each website must answer (robots honoured, private
 * addresses refused) and its own title must name that company. When the model's domain fails, the name is tried on a few
 * endings at the same time (the founder's own first), and a guessed domain is kept only if the site is in the same trade.
 * Returns what each site calls itself, so the founder can judge.
 */
export async function POST(req: Request) {
  if (!rateLimit(`check|${clientIp(req)}`, 30)) return jsonError("rate_limited", 429);
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("invalid_json"); }
  const p = Body.safeParse(raw);
  if (!p.success) return jsonError("invalid_request");
  const own = p.data.own ? cleanDomain(p.data.own) : null;
  const ownKey = own ? nameKey(own.split(".")[0]) : "";
  const checked = await Promise.all(p.data.sites.map(async (s) => {
    const base = { name: s.name, overlap: s.overlap ?? "" };
    const domain = cleanDomain(s.website);
    if (!domain) return { ...base, ok: false, domain: s.website, title: "", reason: "invalid_domain" };
    if (domain === own || (ownKey && nameKey(s.name) === ownKey)) return { ...base, ok: false, domain, title: "", reason: "your_own_site" };
    // The other endings start at the same time, but a right first answer does not wait for them.
    const altsP = Promise.all(fallbackDomains(s.name, domain, p.data.tlds ?? []).map((d) => check(s.name, d))).catch(() => [] as Checked[]);
    const first = await check(s.name, domain);
    const pick = first.ok ? first : (await altsP).find((a) => a.ok && sameTrade(a.text, `${s.overlap ?? ""} ${p.data.context ?? ""}`));
    const { text: _text, ...out } = pick ?? first;
    void _text;
    return { ...base, ...out, ...(pick && pick !== first ? { corrected: domain } : {}) };
  }));
  // Two names can land on the same site: keep the first.
  const kept = new Set<string>(own ? [own] : []);
  const sites = checked.map((s) => {
    if (!s.ok) return s;
    if (kept.has(s.domain)) return { ...s, ok: false, reason: "duplicate" };
    kept.add(s.domain);
    return s;
  });
  return Response.json({ ok: true, sites });
}
