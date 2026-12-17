import { PREAMBLE, untrusted } from "./common";
import { RivalSuggestOutput, type RivalSuggestIn } from "../schemas";

// The one task that names websites. It gives bare domains, never links, and Vigie keeps a domain only if the site answers
// and its own title names that company (lib/start/rivalMatch.ts); the founder then confirms each rival before anything is read.
const NO_URLS = "Never output URLs. Refer to items only by the IDs given (like C1, O2, A3).";
if (!PREAMBLE.includes(NO_URLS)) throw new Error("rivalSuggest: the shared preamble changed; update its URL rule here");

export const PROMPT_VERSION = "s2";
export const OutputSchema = RivalSuggestOutput;
export const system = `${PREAMBLE.replace(NO_URLS, "Give each company's website as a bare domain such as example.com: no paths, no links. Vigie checks every domain before showing it.")}

Task: name this startup's direct competitors: companies its customers would compare it with before buying.
Return JSON: {"rivals":[{"name":"company name","website":"their own domain","overlap":"max 14 words: what this rival sells and to whom, in words specific to it"}]}
Give 4 to 6 rivals, the most direct first. Only companies you are sure exist and still operate, each with its own domain (not a page on a bigger company's site). Prefer rivals of the same kind and market: a French accounting app's rivals are other accounting apps sold in France, not banks. Never the startup itself. If you are unsure, return fewer.`;
export const buildUser = (i: RivalSuggestIn) =>
  [
    `Startup: ${i.startupName}${i.domain ? ` (${i.domain})` : ""}`,
    `What it does: ${untrusted(i.oneLiner)}`,
    i.productDescription && i.productDescription !== i.oneLiner ? `More: ${untrusted(i.productDescription)}` : "",
    i.sectorTags.length ? `Sector: ${i.sectorTags.join(", ")}` : "",
    i.icpText && i.icpText !== i.oneLiner ? `Customers: ${untrusted(i.icpText)}` : "",
  ].filter(Boolean).join("\n");
