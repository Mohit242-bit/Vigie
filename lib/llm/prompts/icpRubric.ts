import { PREAMBLE, untrusted } from "./common";
import { IcpRubricOutput, type IcpRubricIn } from "../schemas";

export const PROMPT_VERSION = "r1";
export const OutputSchema = IcpRubricOutput;
export const system = `${PREAMBLE}

Task: turn the founder's description of their ideal customer into a scoring checklist for public job posts.
Return JSON: {"attributes":[{"key":"snake_case","label":"max 5 words","keywords":["3-8 lowercase words/phrases likely to appear in job posts"],"weight":1-5,"kind":"positive"|"disqualifier"}],
"clarifyingQuestions":["max 2"]}
4-8 positive attributes, 0-3 disqualifiers. Keywords must be literal strings to search for, not descriptions.`;
export const buildUser = (i: IcpRubricIn) => `Product: ${i.productDescription}\nICP: ${untrusted(i.icpText)}`;
