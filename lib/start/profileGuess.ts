// A first guess at the founder's profile from their own homepage: name, one line, customer and tags.
// Deterministic (no AI call, no tokens): the page's title, description and first heading say most of it,
// and the founder checks and edits every field before anything is saved.
import * as cheerio from "cheerio";

export interface SiteMeta { title: string; siteName: string; description: string; h1: string }
export interface ProfileGuess { startupName: string; oneLiner: string; productDescription: string; sectorTags: string[]; icpText: string }

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** The title, site name, description and first heading of a page. */
export function siteMeta(html: string): SiteMeta {
  const $ = cheerio.load(html);
  const meta = (sel: string) => clean($(sel).first().attr("content"));
  return {
    title: clean($("title").first().text()).slice(0, 200),
    siteName: (meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]')).slice(0, 80),
    description: (meta('meta[name="description"]') || meta('meta[property="og:description"]') || meta('meta[name="twitter:description"]')).slice(0, 400),
    h1: clean($("h1").first().text()).slice(0, 200),
  };
}

const TAGS: [string, RegExp][] = [
  ["ai", /\b(ai|a\.i\.|artificial intelligence|llms?|machine learning|agents?|agentic|gpt|copilot)\b/gi],
  ["devtools", /\b(developers?|apis?|sdks?|code|coding|engineering teams?|engineers|deploy(?:ments?)?|git|open[- ]source)\b/gi],
  ["fintech", /\b(payments?|invoic\w*|banking|finance|financial|accounting|billing|payroll|expenses?)\b/gi],
  ["healthtech", /\b(health\w*|patients?|clinics?|clinical|medical|doctors?|care teams?)\b/gi],
  ["edtech", /\b(learning|learners|students?|courses?|education|teachers?|schools?)\b/gi],
  ["ecommerce", /\b(e-?commerce|online stores?|merchants?|checkout|shopify|retail(?:ers)?)\b/gi],
  ["marketing", /\b(marketing|marketers|seo|campaigns?|newsletters?|email marketing|social media|ads|advertis\w*)\b/gi],
  ["sales", /\b(sales|crm|leads?|prospect\w*|outbound|revenue teams?)\b/gi],
  ["productivity", /\b(productivity|notes|docs|documents|calendars?|tasks?|project management|planning|workspace|collaborat\w*)\b/gi],
  ["design", /\b(design|designers?|prototyp\w*|ui|ux|whiteboard)\b/gi],
  ["security", /\b(security|secure|compliance|soc ?2|identity|authentication|auth|privacy)\b/gi],
  ["data", /\b(data|analytics|databases?|warehouse|dashboards?|metrics|observability)\b/gi],
  ["hr", /\b(hiring|recruit\w*|hr|human resources|employees?|people ops|talent)\b/gi],
  ["climate", /\b(climate|carbon|energy|solar|sustainab\w*|emissions)\b/gi],
  ["legal", /\b(legal|lawyers?|contracts?|law firms?)\b/gi],
  ["saas", /\b(saas|software|platform|teams?|businesses|startups?)\b/gi],
];

/** Up to four sector tags, most-mentioned first. Used to rank events; the founder can change them. */
export function guessTags(text: string): string[] {
  return TAGS.map(([tag, re]) => [tag, (text.match(re) ?? []).length] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);
}

const SEP = /\s+[|–—:·•-]\s+/;

/** The company name: the site name, else the title part that matches the domain, else the domain's own name. */
export function guessName(meta: Pick<SiteMeta, "title" | "siteName">, domain: string): string {
  const label = domain.replace(/^www\./, "").split(".")[0];
  const fromDomain = label.charAt(0).toUpperCase() + label.slice(1);
  if (meta.siteName && meta.siteName.length <= 40) return meta.siteName;
  const parts = meta.title.split(SEP).map((p) => p.trim()).filter(Boolean);
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const match = parts.find((p) => squash(p) === squash(label) || (squash(p).includes(squash(label)) && p.length <= 30));
  return match ?? fromDomain;
}

/** One sentence, at most `max` characters, cut at a sentence or word boundary. */
function sentence(s: string, max = 140): string {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const dot = cut.lastIndexOf(". ");
  return dot > 60 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
}

/** Who it is for, when the page says so ("… for engineering teams", "built for small businesses"). */
export function guessCustomer(text: string): string {
  const m = /\b(?:built |made |designed )?for ((?:(?:small|modern|growing|fast-growing|high-growth|early-stage|seed-stage|b2b|enterprise|global|busy|independent|remote)\s+)*[a-z][a-z0-9&/ -]{2,50}?(?:teams?|businesses|companies|startups|founders|developers|engineers|creators|agencies|marketers|designers|freelancers|shops|stores|brands|clinics|schools|organizations|organisations|enterprises|people|professionals|users))\b/i.exec(text);
  if (!m) return "";
  const who = m[1].replace(/\s+/g, " ").trim();
  // "your team", "millions of people", "all businesses": true but useless for finding customers.
  const core = who.toLowerCase().replace(/^(?:(?:your|our|the|all|every|any|over|more than|millions of|thousands of|hundreds of|\d[\d,.]*\s*(?:million|k|m)?)\s+)+/, "");
  return /^(?:people|users|teams?|everyone|businesses|companies|professionals|organi[sz]ations)$/.test(core) ? "" : who;
}

/** The founder's profile, guessed from their homepage. Every field is shown for them to check before it is saved. */
export function guessProfile(meta: SiteMeta, lines: string[], domain: string): ProfileGuess {
  const startupName = guessName(meta, domain);
  const titleRest = meta.title.split(SEP).map((p) => p.trim()).filter((p) => p && p.toLowerCase() !== startupName.toLowerCase()).join(" · ");
  const firstLong = lines.find((l) => l.length >= 40 && l.length <= 220) ?? "";
  const oneLiner = sentence(meta.description || meta.h1 || titleRest || firstLong);
  const text = [meta.title, meta.description, meta.h1, ...lines.slice(0, 60)].join("\n");
  const who = guessCustomer([meta.description, meta.h1, meta.title, ...lines.slice(0, 40)].join(". "));
  return {
    startupName,
    oneLiner,
    productDescription: sentence(meta.description || firstLong, 300),
    sectorTags: guessTags(text),
    icpText: who ? who.charAt(0).toUpperCase() + who.slice(1) : "",
  };
}
