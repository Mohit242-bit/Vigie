// Prompt assembly and answer checking shared by every lane: the cloud gateway (server) and the on-device lane (browser).
// Pure: no I/O, no keys, safe to import on both sides.
import { z } from "zod";
import type { Task } from "./schemas";
import * as triage from "./prompts/triage";
import * as analyze from "./prompts/analyze";
import * as icpRubric from "./prompts/icpRubric";
import * as accountExtract from "./prompts/accountExtract";
import * as opener from "./prompts/opener";
import * as oppExtract from "./prompts/oppExtract";
import * as rivalSuggest from "./prompts/rivalSuggest";
import * as siteKnown from "./prompts/siteKnown";

export const PROMPTS = { triage, analyze, icpRubric, accountExtract, opener, oppExtract, rivalSuggest, siteKnown } as const;
export interface ChatMsg { role: "system" | "user" | "assistant"; content: string }

export function buildMessages(task: Task, input: unknown): [ChatMsg, ChatMsg] {
  const p = PROMPTS[task] as { system: string | ((d: string) => string); buildUser: (i: never) => string };
  const sys = typeof p.system === "function" ? p.system((input as { today: string }).today) : p.system;
  return [{ role: "system", content: sys }, { role: "user", content: p.buildUser(input as never) }];
}

export function stripCodeFences(text: string): string {
  let t = text.trim();
  t = t.replace(/^```[a-zA-Z]*\s*\n?/, "").replace(/\n?```\s*$/, "").trim();
  if (!t.startsWith("{")) {
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) t = t.slice(a, b + 1);
  }
  return t;
}
export const stripThink = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

/** Parse a model reply against the task's output schema; the error text feeds the one repair attempt. */
export function parseOutput(schema: z.ZodType, text: string): { ok: true; data: unknown } | { ok: false; error: string } {
  let obj: unknown;
  try { obj = JSON.parse(stripCodeFences(text)); } catch { return { ok: false, error: "reply was not valid JSON" }; }
  const r = schema.safeParse(obj);
  return r.success ? { ok: true, data: r.data } : { ok: false, error: z.prettifyError(r.error) };
}
