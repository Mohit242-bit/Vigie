import { z } from "zod";
import { safeFetch } from "@/lib/engine/fetch.server";
import { extractLines } from "@/lib/engine/extract";
import { guessProfile, siteMeta } from "@/lib/start/profileGuess";
import { clientIp, jsonError, rateLimit, cleanDomain } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({ domain: z.string().min(3).max(200) });

/** Reads the founder's own homepage and guesses their profile. No AI call: the page's title, description and headings. */
export async function POST(req: Request) {
  if (!rateLimit(`site|${clientIp(req)}`, 30)) return jsonError("rate_limited", 429);
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("invalid_json"); }
  const p = Body.safeParse(raw);
  const domain = p.success ? cleanDomain(p.data.domain) : null;
  if (!domain) return jsonError("invalid_domain");
  const r = await safeFetch(`https://${domain}/`, { respectRobots: true, maxBytes: 2_000_000, timeoutMs: 12_000 });
  if (!r.ok) return Response.json({ ok: false, domain, error: r.error ?? `http_${r.status}` });
  const meta = siteMeta(r.body);
  const lines = extractLines(r.body, r.contentType).slice(0, 80);
  return Response.json({ ok: true, domain, profile: guessProfile(meta, lines, domain) });
}
