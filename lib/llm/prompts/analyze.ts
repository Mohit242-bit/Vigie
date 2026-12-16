import { PREAMBLE, untrusted, clip } from "./common";
import { AnalyzeOutput, type AnalyzeIn } from "../schemas";

export const PROMPT_VERSION = "a1";
export const OutputSchema = AnalyzeOutput;
export const system = `${PREAMBLE}

Task: explain ONE competitor change factually, then propose 2-3 COMPETING explanations for why it happened.
Rules:
- summary: factual, max 35 words, only facts present in the change text and detected signals.
- evidence: 1-3 quotes copied EXACTLY (verbatim, 12-300 characters) from BEFORE or AFTER, with the side.
- hypotheses: 2 or 3, mutually distinct. At least one must be a mundane explanation (e.g. a test, cleanup, or routine update).
  Each hypothesis needs 1-2 tripwires: observable future signals that would support it. Use only these tripwire types:
   price_change {direction:"up"|"down"|"any", minPct?:number}
   plan_change {change:"added"|"removed"|"any"}
   job_signal {function:"sales"|"enterprise"|"marketing"|"engineering"|"ai"|"security"|"support"|"leadership", minCount:number}
   keyword {pattern:"word1|word2"}   (plain words separated by |)
   page_revert {}
   manual {question:"..."}
  windowDays between 7 and 120.
- implications: max 3 short points about what this could mean FOR THE FOUNDER (not advice, no "you should").
- questionsForFounder: max 2 questions that help the founder decide.
Do not state which hypothesis is true. Do not invent numbers.
Return JSON:
{"summary":"","evidence":[{"quote":"","side":"before"|"after"}],
 "hypotheses":[{"label":"max 8 words","explanation":"max 45 words","tripwires":[{"type":"","params":{},"windowDays":30,"description":"max 20 words"}]}],
 "implications":[""],"questionsForFounder":[""],"insufficientEvidence":false}`;

export function buildUser(i: AnalyzeIn): string {
  return `Founder: ${i.founder.startupName}: ${i.founder.oneLiner}. ICP: ${clip(i.founder.icpText, 300)}.
Rival: ${i.rival}. Source: ${i.sourceType}. Period: ${i.fromAt} -> ${i.toAt}.
Detected signals (computed by code, trustworthy): ${i.signals || "none"}
Recent surfaced changes for this rival: ${i.recent.length ? i.recent.join(" ; ") : "none"}
Library suggestions for this category (you may adapt or replace): ${i.librarySuggestions.join(" ; ") || "none"}
${untrusted(`BEFORE:\n${clip(i.before, 1500)}\nAFTER:\n${clip(i.after, 1500)}`)}`;
}
