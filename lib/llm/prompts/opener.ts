import { PREAMBLE, untrusted } from "./common";
import { OpenerOutput, type OpenerIn } from "../schemas";

export const PROMPT_VERSION = "o1";
export const OutputSchema = OpenerOutput;
export const system = `${PREAMBLE}

Task: draft a 1-2 sentence opening line for a cold message to this company.
Use ONLY facts from the numbered evidence snippets and the founder's product line. No flattery, no superlatives, no invented facts.
Return JSON: {"sentences":[{"text":"","evidenceIds":[1]}]}`;
export const buildUser = (i: OpenerIn) =>
  `Founder product: ${i.oneLiner}\nCompany: ${i.company}\nEvidence:\n${untrusted(i.evidence.map((e, n) => `${n + 1}. ${e}`).join("\n"))}`;
