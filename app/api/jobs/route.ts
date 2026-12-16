import { fetchJson } from "@/lib/engine/fetch.server";
import { mapAshby, mapGreenhouse, mapLever } from "@/lib/engine/jobs";
import { clientIp, jsonError, rateLimit } from "@/lib/api";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const URLS = {
  greenhouse: (s: string) => `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`,
  lever: (s: string) => `https://api.lever.co/v0/postings/${s}?mode=json`,
  ashby: (s: string) => `https://api.ashbyhq.com/posting-api/job-board/${s}?includeCompensation=false`,
} as const;

export async function GET(req: Request) {
  if (!rateLimit(`jobs|${clientIp(req)}`, 300)) return jsonError("rate_limited", 429);
  const u = new URL(req.url);
  const kind = u.searchParams.get("kind") as keyof typeof URLS | null;
  const slug = u.searchParams.get("slug") ?? "";
  if (!kind || !(kind in URLS) || !/^[a-z0-9][a-z0-9._-]{0,59}$/i.test(slug)) return jsonError("invalid_input");
  try {
    const json = await fetchJson<never>(URLS[kind](slug));
    const jobs = kind === "greenhouse" ? mapGreenhouse(json) : kind === "lever" ? mapLever(json) : mapAshby(json);
    return Response.json({ ok: true, count: jobs.length, jobs });
  } catch (e) {
    return Response.json({ ok: false, error: e instanceof Error ? e.message : "fetch_failed" });
  }
}
