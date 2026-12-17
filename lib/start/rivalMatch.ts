import type { SiteMeta } from "./profileGuess";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const PARKED = /\b(domain (name )?(is )?for sale|buy this domain|this domain (is|may be) for sale|domain parking|parked (free|domain)|hugedomains|sedo|afternic|dan\.com|coming soon|opening soon|launching soon|under construction|just another wordpress site|site en construction|bient[oô]t disponible)\b/i;

/** "Notion Labs, Inc." → "notionlabs"; legal suffixes and a trailing ".com" do not count. */
export function nameKey(name: string): string {
  return norm(name.replace(/\b(inc|ltd|llc|sas|sa|gmbh|corp|corporation|limited|plc)\b\.?/gi, "").replace(/\.(com|io|ai|app|co|so|fr|dev)\b/gi, ""));
}

/**
 * Is this the website of the company the model named? The page must not be parked or a placeholder, and its own title,
 * site name or first heading must contain the name. A domain that merely spells the name ("linear.com" for Linear) is not
 * enough: another company can own it, so the page has to say who it is.
 */
export function nameMatches(name: string, meta: Pick<SiteMeta, "title" | "siteName" | "h1" | "description">): boolean {
  const n = nameKey(name);
  if (n.length < 2) return false;
  const shown = [meta.siteName, meta.title, meta.h1].filter(Boolean).join(" ");
  if (!shown || PARKED.test(`${shown} ${meta.description}`)) return false;
  return n.length >= 3 ? norm(shown).includes(n) : new RegExp(`(^|[^a-z0-9])${n}([^a-z0-9]|$)`, "i").test(shown.toLowerCase());
}

const label = (d: string) => d.replace(/^www\./, "").split(".")[0];
const registrable = (d: string) => d.split(".").slice(-2).join(".");

/** sendgrid.com now answers as twilio.com: that is another company's site, not SendGrid's own. */
export function movedAway(name: string, asked: string, landed: string): boolean {
  if (registrable(asked) === registrable(landed)) return false;
  const n = nameKey(name), l = norm(label(landed));
  return !(l.includes(n) || (l.length >= 4 && n.includes(l)));
}

const COMMON = ["com", "io", "co", "fr"];
/**
 * Other domains to try when the one a model gave fails (models often know a company but not its domain: dougs.io for
 * dougs.fr): the name on the founder's own endings first, then common ones. At most three; only plain names.
 */
export function fallbackDomains(name: string, tried: string, hintTlds: string[]): string[] {
  const key = nameKey(name);
  if (!/^[a-z0-9]{3,30}$/.test(key)) return [];
  return [...new Set([...hintTlds, ...COMMON])].map((t) => `${key}.${t}`).filter((d) => d !== tried).slice(0, 3);
}

// Words every company uses about itself: sharing one says nothing about being in the same trade.
const GENERIC = new Set(("about across also always best better build built business businesses cloud companies company digital easy every fast " +
  "free from global help into leading made make more most online platform power powerful product products service services simple small smart " +
  "software solution solutions start startup startups team teams their them they this tool tools users using with work world your yours french " +
  "france english pour avec dans votre vous notre nous leur leurs plus tout tous toutes entreprise entreprises logiciel logiciels ligne simple efficace").split(" "));
const topics = (s: string) => new Set(s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERIC.has(w)).map((w) => w.slice(0, 5)));

/**
 * A guessed domain must also be in the same trade: koban.com is a security company, not the invoicing app the model meant.
 * True when the site's own title and description share a topic word (first five letters) with what the founder and the
 * model said the rival does.
 */
export function sameTrade(siteText: string, context: string): boolean {
  const b = topics(context);
  for (const w of topics(siteText)) if (b.has(w)) return true;
  return false;
}
