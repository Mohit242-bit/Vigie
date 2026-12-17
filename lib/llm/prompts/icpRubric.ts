import { PREAMBLE, untrusted } from "./common";
import { IcpRubricOutput, type IcpRubricIn } from "../schemas";

export const PROMPT_VERSION = "r2";
export const OutputSchema = IcpRubricOutput;
export const system = `${PREAMBLE}

Task: turn the founder's description of their ideal customer into a scoring checklist for public job posts (Hacker News "Who is hiring").
A job post shows a company's stage (seed, series a), its size (team of 20), its industry, the roles it hires (product manager, scrum master),
the tools it uses (jira, hubspot, stripe) and where it works (remote, paris). Pick the signals that say a company is likely to need this product.
Return JSON: {"attributes":[{"key":"snake_case","label":"max 5 words","keywords":["3-8 short lowercase phrases that appear word for word in job posts"],"weight":1-5,"kind":"positive"|"disqualifier"}],
"clarifyingQuestions":["max 2"]}
4-8 positive attributes, 0-3 disqualifiers. Include at least one attribute for the roles they hire and one for their tools or stack.
Keywords are literal search strings of one to three words: never numbers or ranges ("10-200 people"), never descriptions.`;
export const buildUser = (i: IcpRubricIn) => `Product: ${i.productDescription}\nICP: ${untrusted(i.icpText)}`;
