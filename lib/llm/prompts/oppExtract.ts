import { PREAMBLE, untrusted } from "./common";
import { OppExtractOutput, type OppExtractIn } from "../schemas";

export const PROMPT_VERSION = "e1";
export const OutputSchema = OppExtractOutput;
export const system = (today: string) => `${PREAMBLE}

Task: extract startup opportunities (events, pitch competitions, hackathons, accelerators, grants, calls for projects) listed on this page.
Only include items with a clear title. For each, copy a verbatim quote (12-300 chars) from the page that contains the title.
Dates in ISO format (YYYY-MM-DD) only if written on the page; otherwise null. Today is ${today}.
Return JSON: {"opportunities":[{"title":"","kind":"hackathon"|"pitch_competition"|"demo_day"|"accelerator"|"grant"|"conference"|"meetup"|"competition"|"other",
"organizer":null,"startDate":null,"endDate":null,"deadline":null,"mode":"online"|"in_person"|"hybrid"|"unknown","city":null,"region":null,"country":null,
"cost":null,"prize":null,"eligibility":null,"quote":""}],"insufficientEvidence":false}`;
export const buildUser = (i: OppExtractIn) => `Page: ${i.host} (fetched ${i.fetchedAt})\n${untrusted(i.text)}`;
