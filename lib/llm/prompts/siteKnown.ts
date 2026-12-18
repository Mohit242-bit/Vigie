import { PREAMBLE, untrusted } from "./common";
import { SiteKnownOutput, type SiteKnownIn } from "../schemas";

// Used only when the founder's own homepage turns automated readers away (Cloudflare's "Just a moment…" page answers 403).
// Vigie does not get around that: it asks what the model already knows about the company, labels the result as the AI's,
// and the founder checks every field before anything is saved.
export const PROMPT_VERSION = "k1";
export const OutputSchema = SiteKnownOutput;
export const system = `${PREAMBLE}

Task: Vigie could not read this startup's homepage: the site turns away automated readers. From your own knowledge of the company that owns this exact domain, fill in its profile for the founder to check.
Return JSON: {"known":true,"startupName":"its usual name","oneLiner":"max 25 words: what it does, for whom","sectorTags":["2-4 short lowercase tags"],"icpText":"max 20 words: who buys or uses it"}
If you do not know for certain which company owns this domain and what it sells, return {"known":false} and nothing else. Never guess from the words in the domain name.`;
export const buildUser = (i: SiteKnownIn) => `Domain: ${untrusted(i.domain)}`;
