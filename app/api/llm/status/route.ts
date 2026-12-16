import { getGatewayStatus } from "@/lib/llm/gateway.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Capacity of the server's own free-tier keys: lane names, usage counters and cooldowns. No keys, no prompts. */
export async function GET() {
  try {
    return Response.json({ ok: true, ...(await getGatewayStatus()) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, mode: "rules_only", lanes: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
