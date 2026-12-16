import type { SourceType } from "@/lib/types";
import { PRE_RE, POST_RE } from "./prices";

export interface QualityResult { valid: boolean; reason?: string }

export function checkQuality(lines: string[], sourceType: SourceType): QualityResult {
  const text = lines.join("\n");
  if (text.length < 200) return { valid: false, reason: "too_short" };
  if (lines.some((l) => /^\d+:[\[{"I]/.test(l)) || text.includes("$Sreact")) return { valid: false, reason: "rsc_payload" };
  if (/just a moment|attention required|cf-browser-verification|enable javascript and cookies/i.test(text)) {
    return { valid: false, reason: "bot_challenge" };
  }
  if (lines.length < 40 && lines.some((l) => /^(404|page not found|this page could not be found)/i.test(l))) {
    return { valid: false, reason: "not_found" };
  }
  if (sourceType === "pricing") {
    const hasPrice = [PRE_RE, POST_RE].some((re) => { re.lastIndex = 0; const hit = re.test(text); re.lastIndex = 0; return hit; });
    if (!hasPrice && !/free|pricing|plan/i.test(text)) return { valid: false, reason: "no_pricing_content" };
  }
  return { valid: true };
}
