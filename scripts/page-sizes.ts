// How long are real pricing pages, once Vigie has turned them into text? This decides what a "just send both pages to a big model"
// agent costs, and whether it even fits a free tier. One polite GET per page (robots.txt respected, VigieBot user agent, the same
// SSRF-safe fetcher and text extractor as the app). Nothing is stored but the sizes.
//   npm run pages:measure            # prints the table
//   npm run pages:measure -- --write # also writes data/evals/page-sizes.json
//   npm run pages:measure -- --again # no network: recompute the summary from the sizes already in data/evals/page-sizes.json
import fs from "node:fs";
import { safeFetch } from "@/lib/engine/fetch.server";
import { extractLines } from "@/lib/engine/extract";

try { process.loadEnvFile(".env.local"); } catch { /* optional */ }
process.env.VIGIE_USER_AGENT ??= "VigieBot/0.1 (+https://github.com/Mohit242-bit/Vigie)";

// Public pricing pages of well-known software companies (invoicing and accounting first, the eval's market; then general SaaS).
const PAGES = [
  "https://www.freshbooks.com/pricing",
  "https://www.zoho.com/invoice/pricing.html",
  "https://www.waveapps.com/pricing",
  "https://www.xero.com/us/pricing-plans/",
  "https://quickbooks.intuit.com/pricing/",
  "https://www.notion.com/pricing",
  "https://linear.app/pricing",
  "https://slack.com/pricing",
  "https://www.figma.com/pricing/",
  "https://www.canva.com/pricing/",
  "https://airtable.com/pricing",
  "https://zapier.com/pricing",
  "https://www.intercom.com/pricing",
  "https://vercel.com/pricing",
  "https://supabase.com/pricing",
  "https://github.com/pricing",
  "https://www.atlassian.com/software/jira/pricing",
  "https://stripe.com/pricing",
  "https://www.hubspot.com/pricing/marketing",
  "https://mailchimp.com/pricing/",
];

/**
 * Characters per token of the request (both pages plus the prompt), from Groq's own counts for three real one-prompt requests on
 * 16 Dec 2026 (`npm run eval:real`): FreshBooks 4.03 (the count in its HTTP 413 refusal), QuickBooks 4.43, Xero 4.63 (the
 * `usage.prompt_tokens` of the answer). 4.4 is about their mean, so a page within some 8% of the limit could fall either side.
 */
export const CHARS_PER_TOKEN = 4.4;
/** What the one-prompt baseline adds around the two pages: its system prompt (902 characters) and the founder/rival header. */
const PROMPT_CHARS = 1150;
/** Its answers on Xero and QuickBooks were 641 and 708 tokens. Groq does not reserve the answer up front (checked 16 Dec 2026: a
 * 78-token prompt with max_tokens 30,000 is accepted), but the answer counts in the same per-minute window as the prompt. */
const ANSWER_TOKENS = 700;
/** Groq free plan, per model: 8,000 tokens per minute (console.groq.com/docs/rate-limits, checked 2026-12-16). A single request
 * whose prompt is larger is refused outright (HTTP 413: FreshBooks, `npm run eval:real`). */
const FREE_TPM = 8000;

interface Measured { url: string; ok: boolean; why?: string; lines?: number; chars?: number; tokens?: number; request?: number }
/** Recomputes the estimates from the measured size only, so a re-run (--again) never carries stale fields forward. */
const estimate = ({ url, ok, why, lines, chars }: Measured): Measured => (ok && chars ? { url, ok, lines, chars, tokens: Math.round(chars / CHARS_PER_TOKEN), request: Math.round((2 * chars + PROMPT_CHARS) / CHARS_PER_TOKEN) } : { url, ok, why });

function summarize(pages: Measured[], measuredAt = new Date().toISOString()) {
  const ok = pages.map(estimate).filter((m) => m.ok).sort((a, b) => a.tokens! - b.tokens!);
  const median = ok.length ? ok[Math.floor(ok.length / 2)].tokens! : 0;
  const refused = ok.filter((m) => m.request! > FREE_TPM);
  // Accepted, but with the answer the call uses more than the minute's budget, so the next call waits.
  const wholeMinute = ok.filter((m) => m.request! <= FREE_TPM && m.request! + ANSWER_TOKENS > FREE_TPM);
  const requests = ok.map((m) => m.request!).sort((a, b) => a - b);
  return {
    summary: {
      measuredAt, pages: pages.length, read: ok.length, medianTokens: median, minTokens: ok[0]?.tokens ?? 0, maxTokens: ok.at(-1)?.tokens ?? 0,
      refused: refused.length, refusedPages: refused.map((m) => new URL(m.url).hostname.replace(/^www\./, "")),
      medianRequest: requests.length ? requests[Math.floor(requests.length / 2)] : 0,
      wholeMinute: wholeMinute.length, wholeMinutePages: wholeMinute.map((m) => new URL(m.url).hostname.replace(/^www\./, "")),
      freeTpm: FREE_TPM, charsPerToken: CHARS_PER_TOKEN, answerTokens: ANSWER_TOKENS,
    },
    pages: pages.map(estimate),
  };
}

async function main() {
  let pages: Measured[] = [];
  let measuredAt: string | undefined;
  if (process.argv.includes("--again")) {
    const prev = JSON.parse(fs.readFileSync("data/evals/page-sizes.json", "utf8")) as { pages: Measured[]; summary: { measuredAt: string } };
    pages = prev.pages; measuredAt = prev.summary.measuredAt;
  } else {
    for (const url of PAGES) {
      const r = await safeFetch(url, { maxBytes: 4_000_000, timeoutMs: 20_000 });
      if (!r.ok) { pages.push({ url, ok: false, why: r.error ?? `HTTP ${r.status}` }); console.log(`${url}  skipped: ${r.error ?? `HTTP ${r.status}`}`); continue; }
      const lines = extractLines(r.body, r.contentType);
      const chars = lines.join("\n").length;
      // Too little text means the page is drawn by JavaScript: the extractor (like any agent without a browser) sees a shell.
      if (chars / CHARS_PER_TOKEN < 150) { pages.push({ url, ok: false, why: "drawn by JavaScript: almost no text without a browser" }); console.log(`${url}  skipped: rendered by JavaScript`); continue; }
      pages.push({ url, ok: true, lines: lines.length, chars });
    }
  }
  const { summary, pages: est } = summarize(pages, measuredAt);
  for (const m of est) if (m.ok) console.log(`${m.url}  ${m.lines} lines, ~${m.tokens} tokens; one-prompt request ~${m.request} tokens`);
  console.log(`\n${summary.read} of ${summary.pages} pages readable without JavaScript. Median ~${summary.medianTokens} tokens of text (min ${summary.minTokens}, max ${summary.maxTokens}).`);
  console.log(`One-prompt request larger than the free ${FREE_TPM}-tokens-per-minute window (refused outright): ${summary.refused} of ${summary.read} (${summary.refusedPages.join(", ")}).`);
  console.log(`Median one-prompt request: ~${summary.medianRequest} tokens of the ${FREE_TPM} a minute.`);
  console.log(`Accepted, but with its ~${ANSWER_TOKENS}-token answer it uses more than a minute's budget: ${summary.wholeMinute} (${summary.wholeMinutePages.join(", ")}).`);
  if (process.argv.includes("--write") || process.argv.includes("--again")) {
    fs.writeFileSync("data/evals/page-sizes.json", JSON.stringify({ about: "Text size of public pricing pages after Vigie's extractor (one GET each, robots.txt respected). Sizes only; no page text is kept.", summary, pages: est }, null, 1));
    console.log("wrote data/evals/page-sizes.json");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
