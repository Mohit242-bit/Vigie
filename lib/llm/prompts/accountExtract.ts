import { PREAMBLE, untrusted, clip } from "./common";
import { AccountExtractOutput, type AccountExtractIn } from "../schemas";

export const PROMPT_VERSION = "x1";
export const OutputSchema = AccountExtractOutput;
export const system = `${PREAMBLE}

Task: for each job post, write a neutral one-line description of the company (max 20 words) using only the post text,
and list up to 3 verbatim snippets (12-160 chars) that show the problem the founder's product solves.
Return JSON: {"accounts":[{"id":"A1","oneLiner":"","problemSnippets":[""],"insufficientEvidence":false}]}`;
export const buildUser = (i: AccountExtractIn) =>
  `Founder product: ${i.oneLiner}\n${untrusted(i.posts.map((p) => `${p.alias} | ${p.company}\n${clip(p.text, 1200)}`).join("\n\n"))}`;
