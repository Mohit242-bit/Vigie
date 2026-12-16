import * as cheerio from "cheerio";
import type { Account } from "@/lib/types";
import { stripPII } from "./privacy";

export interface HnItem { id: number; created_at?: string; text?: string | null; author?: string | null; children?: HnItem[] }

const SUFFIX = /\b(inc|ltd|llc|gmbh|sas|corp|co|pbc|plc)\.?$/i;

/** HTML post → plain text with paragraph breaks. */
export function htmlToText(html: string): string {
  const $ = cheerio.load(`<div>${html.replace(/<p>/gi, "\n<p>").replace(/<br\s*\/?>/gi, "\n")}</div>`);
  return $("div").text().replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

export function cleanCompany(raw: string): string {
  return raw.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim().replace(SUFFIX, "").replace(/[,.\s]+$/, "").trim();
}

export function domainOf(text: string): string | undefined {
  const m = text.match(/https?:\/\/(?:www\.)?([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i);
  return m?.[1].toLowerCase();
}

/** Map Algolia HN "Who is hiring?" thread items to accounts. The author is never read or stored. */
export function mapHnThread(thread: HnItem): Account[] {
  const out: Account[] = [];
  for (const c of thread.children ?? []) {
    if (!c.text || /^\s*\[(flagged|dead|deleted)\]/i.test(c.text)) continue;
    const text = htmlToText(c.text);
    const first = text.split("\n")[0] ?? "";
    if (!first.includes("|") && first.length > 140) continue; // not a header-style post: skip rather than guess a company name
    if (/^(seeking (work|freelance)|location:\s|available for)/i.test(first) || /\b(résumé|resume)\s*\/\s*cv\b/i.test(text.slice(0, 600))) continue; // job-seeker post, not a hiring company
    const company = cleanCompany(first.split("|")[0] ?? "");
    if (!company || company.length > 60 || /^(remote|onsite|hiring|we)\b/i.test(company)) continue;
    const domain = domainOf(text);
    out.push({
      id: `hn_${c.id}`, source: "hn_whoishiring", company, companyUrl: domain ? `https://${domain}` : undefined,
      postUrl: `https://news.ycombinator.com/item?id=${c.id}`, postedAt: c.created_at, text: stripPII(text),
      matches: [], score: 0, status: "new",
    });
  }
  return out;
}
