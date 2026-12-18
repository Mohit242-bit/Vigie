import { z } from "zod";
import { runTask } from "@/lib/llm/gateway.server";
import { PROVIDERS } from "@/lib/llm/lanes";
import { clientIp, jsonError, rateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 60;

const Provider = z.enum(PROVIDERS as [string, ...string[]]);
const Body = z.object({
  task: z.enum(["triage", "analyze", "icpRubric", "accountExtract", "opener", "oppExtract", "rivalSuggest", "siteKnown"]),
  tier: z.enum(["cheap", "deep"]),
  input: z.unknown(),
  providerOrder: z.array(Provider).max(6).optional(),
  byok: z.object({ groq: z.string().max(200).optional(), gemini: z.string().max(200).optional(), openrouter: z.string().max(200).optional(), github: z.string().max(300).optional() }).optional(),
  noCache: z.boolean().optional(),
  demo: z.boolean().optional(),
});

// NOTE: never log the request body: it can contain the user's BYOK keys and their data.
export async function POST(req: Request) {
  const ip = clientIp(req);
  // burst guard in front of the daily budgets: one browser can't hammer the free tiers
  if (!rateLimit(`llm:${ip}`, 90, 60_000)) return jsonError("too_many_requests", 429, { fallback: "rules", retryAfterSec: 30 });
  let raw: unknown;
  try { raw = await req.json(); } catch { return jsonError("invalid_json"); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return jsonError("invalid_input");
  const result = await runTask({ ...parsed.data, providerOrder: parsed.data.providerOrder as never, ip });
  return Response.json(result, { status: result.ok ? 200 : result.error === "invalid_input" ? 400 : 200 });
}
