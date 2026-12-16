import { getGatewayStatus } from "@/lib/llm/gateway.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const e = process.env;
  let capacity: { mode: string; readyLanes: number; callsLeftToday: number } | null = null;
  try {
    const s = await getGatewayStatus();
    capacity = { mode: s.mode, readyLanes: s.lanes.filter((l) => l.state === "ready").length, callsLeftToday: s.callsLeftToday };
  } catch { /* health must never fail because of the AI layer */ }
  return Response.json({
    ok: true,
    ai: {
      groq: !!e.GROQ_API_KEY, gemini: !!e.GEMINI_API_KEY, openrouter: !!e.OPENROUTER_API_KEY,
      github: !!e.GITHUB_MODELS_TOKEN, ollama: !!e.OLLAMA_BASE_URL,
    },
    capacity,
    cd: !!e.CHANGEDETECTION_URL,
    time: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}
