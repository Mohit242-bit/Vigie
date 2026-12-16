import { z } from "zod";
import { safeFetch } from "@/lib/engine/fetch.server";
import { extractLines } from "@/lib/engine/extract";
import { checkQuality } from "@/lib/engine/quality";
import { sha256Hex } from "@/lib/hash";
import { clientIp, jsonError, rateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ url: z.string().url().max(2000), sourceType: z.enum(["pricing", "changelog", "homepage", "blog", "jobs", "custom"]).default("custom") });

export async function POST(req: Request) {
  if (!rateLimit(`fetch|${clientIp(req)}`, 300)) return jsonError("rate_limited", 429);
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("invalid_json"); }
  const p = Body.safeParse(raw);
  if (!p.success) return jsonError("invalid_input");
  const r = await safeFetch(p.data.url, { respectRobots: true });
  if (!r.ok) return Response.json({ ok: false, status: r.status, finalUrl: r.finalUrl, error: r.error ?? `http_${r.status}` });
  const lines = extractLines(r.body, r.contentType);
  const q = checkQuality(lines, p.data.sourceType);
  return Response.json({
    ok: true, status: r.status, finalUrl: r.finalUrl, contentType: r.contentType,
    lines, valid: q.valid, invalidReason: q.reason, hash: await sha256Hex(lines.join("\n")), truncated: !!r.truncated,
  });
}
