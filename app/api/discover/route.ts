import { z } from "zod";
import { safeFetch, fetchJson } from "@/lib/engine/fetch.server";
import { extractLines } from "@/lib/engine/extract";
import { checkQuality } from "@/lib/engine/quality";
import { clientIp, jsonError, rateLimit, cleanDomain } from "@/lib/api";
import type { SourceType } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ domain: z.string().min(3).max(200) });
const PATHS: { path: string; type: SourceType }[] = [
  { path: "/pricing", type: "pricing" }, { path: "/plans", type: "pricing" },
  { path: "/changelog", type: "changelog" }, { path: "/releases", type: "changelog" }, { path: "/release-notes", type: "changelog" },
  { path: "/blog", type: "blog" }, { path: "/careers", type: "jobs" }, { path: "/jobs", type: "jobs" }, { path: "/", type: "homepage" },
];
// Tried only when the English paths found nothing of that type: French sites ("/tarifs", "/nouveautes") and localised paths.
const FALLBACK: { path: string; type: SourceType }[] = [
  { path: "/tarifs", type: "pricing" }, { path: "/fr/tarifs", type: "pricing" }, { path: "/en/pricing", type: "pricing" }, { path: "/fr/pricing", type: "pricing" },
  { path: "/nouveautes", type: "changelog" }, { path: "/fr/nouveautes", type: "changelog" }, { path: "/updates", type: "changelog" }, { path: "/whats-new", type: "changelog" },
];
const ATS = [
  { kind: "greenhouse", re: /(?:boards|job-boards)\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9-]+)/i },
  { kind: "lever", re: /jobs\.lever\.co\/([a-z0-9-]+)/i },
  { kind: "ashby", re: /jobs\.ashbyhq\.com\/([a-z0-9-._]+)/i },
] as const;

export async function POST(req: Request) {
  if (!rateLimit(`discover|${clientIp(req)}`, 30)) return jsonError("rate_limited", 429);
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("invalid_json"); }
  const p = Body.safeParse(raw);
  const domain = p.success ? cleanDomain(p.data.domain) : null;
  if (!domain) return jsonError("invalid_domain");

  const found: { type: SourceType; url: string; lines: number; note?: string }[] = [];
  const skipped: { url: string; reason: string }[] = [];
  const atsHits = new Map<string, { kind: (typeof ATS)[number]["kind"]; slug: string }>();
  const seenFinal = new Set<string>();

  // The usual paths at once (a slow site cannot run past the time limit one path after another), then the fallbacks for what is missing.
  const probe = (list: { path: string; type: SourceType }[]) =>
    Promise.all(list.map(async ({ path, type }) => ({ type, url: `https://${domain}${path}`, fallback: FALLBACK.some((f) => f.path === path), r: await safeFetch(`https://${domain}${path}`, { maxBytes: 1_500_000, timeoutMs: 12_000 }) })));
  const take = (results: Awaited<ReturnType<typeof probe>>) => {
    for (const { type, url, fallback, r } of results) {
      if (fallback && found.some((f) => f.type === type)) continue;
      if (!r.ok) { skipped.push({ url, reason: r.error ?? `http_${r.status}` }); continue; }
      for (const a of ATS) for (const m of r.body.matchAll(new RegExp(a.re, "gi"))) atsHits.set(`${a.kind}:${m[1].toLowerCase()}`, { kind: a.kind, slug: m[1] });
      const finalKey = r.finalUrl.replace(/\/$/, "");
      if (seenFinal.has(finalKey)) { skipped.push({ url, reason: "redirects to a page already found" }); continue; }
      const lines = extractLines(r.body, r.contentType);
      const q = checkQuality(lines, type === "jobs" ? "custom" : type);
      if (!q.valid) { skipped.push({ url, reason: q.reason ?? "invalid" }); continue; }
      seenFinal.add(finalKey);
      found.push({ type, url: r.finalUrl, lines: lines.length });
    }
  };
  take(await probe(PATHS));
  const missing = FALLBACK.filter((f) => !found.some((x) => x.type === f.type));
  if (missing.length) take(await probe(missing));

  // Verify each ATS candidate actually returns JSON jobs.
  const ats: { kind: string; slug: string; count: number }[] = [];
  for (const { kind, slug } of atsHits.values()) {
    if (!/^[a-z0-9][a-z0-9._-]{0,59}$/i.test(slug)) continue;
    try {
      const u = kind === "greenhouse" ? `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`
        : kind === "lever" ? `https://api.lever.co/v0/postings/${slug}?mode=json`
        : `https://api.ashbyhq.com/posting-api/job-board/${slug}`;
      const j = await fetchJson<{ jobs?: unknown[] } | unknown[]>(u, { timeoutMs: 10_000 });
      const count = Array.isArray(j) ? j.length : (j.jobs?.length ?? 0);
      if (count > 0) ats.push({ kind, slug, count });
    } catch { /* not a valid board */ }
  }
  return Response.json({ ok: true, domain, found, ats, skipped });
}
