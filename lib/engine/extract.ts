import * as cheerio from "cheerio";
import { normalizeLines } from "./normalize";

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]));
  }
  return v;
}

const REMOVE = [
  "script", "style", "noscript", "svg", "iframe", "template", "nav", "footer", "header:has(nav)",
  'form[action*="search"]', "[role=navigation]", "[role=contentinfo]", "[aria-hidden=true]", "[hidden]",
  "[id*=cookie i]", "[class*=cookie i]", "[id*=consent i]", "[class*=consent i]",
].join(", ");
const BLOCKS = "p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, tr, td, th, dt, dd, table, section, article, main, aside, blockquote, pre, figcaption, summary, label, button, hr";

export function extractLines(html: string, contentType = "text/html"): string[] {
  if (/json/i.test(contentType)) {
    try {
      return normalizeLines(JSON.stringify(sortKeys(JSON.parse(html)), null, 1).split("\n"));
    } catch {
      /* fall through to HTML handling */
    }
  }
  const $ = cheerio.load(html);
  $(REMOVE).remove();
  $("br").replaceWith("\n");
  $(BLOCKS).each((_, el) => {
    $(el).prepend("\n").append("\n");
  });
  // Adjacent inline elements ("Free" + "$0") must not fuse into "Free$0".
  $("span, a, strong, b, em, i, small, sup, sub, time, code, mark").each((_, el) => {
    $(el).prepend(" ").append(" ");
  });
  const text = $("body").length ? $("body").text() : $.root().text();
  return normalizeLines(text.split("\n"));
}
