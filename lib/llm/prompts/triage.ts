import { PREAMBLE, untrusted, clip } from "./common";
import { TriageOutput, type TriageIn } from "../schemas";

export const PROMPT_VERSION = "t1";
export const OutputSchema = TriageOutput;
export const system = `${PREAMBLE}

Task: decide which competitor changes deserve the founder's attention this week.
Surface a change if it could affect the founder's pricing, packaging, positioning, roadmap, sales conversations, or hiring/market plans.
Ignore: cosmetic copy edits, date/counter updates, navigation/footer/legal boilerplate that does not change prices or terms, translations, layout-only changes.
When unsure, surface (missing something important is worse than one extra card).
Return JSON: {"results":[{"id":"C1","decision":"surface"|"ignore","category":"pricing"|"packaging"|"feature"|"positioning"|"hiring"|"partnership"|"legal"|"other","reason":"max 20 words","confidence":0.0-1.0}]}
Include every input id exactly once.`;

export function buildUser(i: TriageIn): string {
  const ex = i.examples?.length
    ? `Past decisions by this founder on similar changes (follow their taste):\n${i.examples.map((e) => `- [${e.choice}] ${e.rival} ${e.sourceType}: ${clip(e.text, 160)}`).join("\n")}\n`
    : "";
  const body = i.changes
    .map((c) => `${c.alias} | rival: ${c.rival} | source: ${c.sourceType} | detected signals: ${c.signals || "none"}\n  BEFORE: ${clip(c.before, 600)}\n  AFTER: ${clip(c.after, 600)}`)
    .join("\n");
  return `Founder: ${i.founder.startupName}: ${i.founder.oneLiner}. Sector: ${i.founder.sectorTags.join(", ")}. Watching rivals: ${i.founder.rivalNames.join(", ")}.\n${ex}${untrusted(body)}`;
}
