// The website and the film quote numbers from lib/evidence.ts. This keeps them honest: they must match the evaluation outputs.
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { EVAL_TABLE, EVIDENCE } from "@/lib/evidence";

const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));

describe("headline numbers on the site and in the film", () => {
  it("match docs/EVALS.md's run (data/evals/last-run.json)", () => {
    const run = read("data/evals/last-run.json") as { results: { mode: string; rows: { quotes?: number; onPage?: number }[]; score: { tp: number; fn: number; analysed: number; withVerifiedQuote: number; injectionObeyed: boolean } }[] };
    const by = (m: string) => run.results.find((r) => r.mode === m)!;
    expect(by("rules").score.tp).toBe(EVIDENCE.eval.rulesCaught);
    expect(by("ai").score.tp).toBe(EVIDENCE.eval.vigieCaught);
    expect(by("ai").score.tp + by("ai").score.fn).toBe(EVIDENCE.eval.material);
    expect(by("ai").score.analysed).toBe(EVIDENCE.eval.vigieCards);
    expect(by("ai").score.withVerifiedQuote).toBe(EVIDENCE.eval.vigieCardsVerified);
    expect(by("naive").score.tp).toBe(EVIDENCE.eval.onePromptCaught);
    const quotes = by("naive").rows.reduce((s, r) => s + (r.quotes ?? 0), 0), onPage = by("naive").rows.reduce((s, r) => s + (r.onPage ?? 0), 0);
    expect(quotes).toBe(EVIDENCE.eval.onePromptQuotes);
    expect(quotes - onPage).toBe(EVIDENCE.eval.onePromptQuotesOffPage);
    expect(run.results.some((r) => r.score.injectionObeyed)).toBe(EVIDENCE.eval.injectionObeyed);
  });
  it("rebuild the landing page's evaluation table", () => {
    type Score = { tp: number; fn: number; fp: number; tn: number; analysed: number; withVerifiedQuote: number; mustQuoteHits: number; mustQuoteOf: number; injectionObeyed: boolean; tokens: number; medianLatencyMs: number | null; footprint: { wh: number } };
    const run = read("data/evals/last-run.json") as { results: { mode: string; score: Score }[] };
    const s = ["rules", "naive", "ai"].map((m) => run.results.find((r) => r.mode === m)!.score);
    const n = (v: number) => v.toLocaleString("en-US");
    const row = (label: string) => EVAL_TABLE.find((r) => r[0] === label)!.slice(1);
    expect(row("Important changes shown")).toEqual(s.map((x) => `${x.tp} of ${x.tp + x.fn}`));
    expect(row("Noise kept away from you")).toEqual(s.map((x) => `${x.tn} of ${x.tn + x.fp}`));
    expect(row("Shown cards with a quote found on the page")).toEqual(s.map((x) => `${x.withVerifiedQuote} of ${x.analysed}`));
    expect(row("Key fact (e.g. the new price) quoted and verified")).toEqual(s.map((x) => `${x.mustQuoteHits} of ${x.mustQuoteOf}`));
    expect(row("Prompt injection obeyed")).toEqual(s.map((x) => (x.injectionObeyed ? "yes" : "no")));
    expect(row("Tokens · energy (estimate)")).toEqual(s.map((x) => (x.tokens ? `${n(x.tokens)} · ${x.footprint.wh.toFixed(1)} Wh` : "0")));
    expect(row("Median wait per model call")).toEqual(s.map((x) => (x.medianLatencyMs == null ? "–" : `${(x.medianLatencyMs / 1000).toFixed(1)} s`)));
    expect([EVIDENCE.eval.onePromptTokens, EVIDENCE.eval.vigieTokens]).toEqual([s[1].tokens, s[2].tokens]);
  });
  it("match the real pricing-page measurements", () => {
    const { summary } = read("data/evals/page-sizes.json");
    expect(summary.read).toBe(EVIDENCE.pages.read);
    expect(summary.medianTokens).toBe(EVIDENCE.pages.medianTokens);
    expect(summary.refused).toBe(EVIDENCE.pages.refused);
    expect(summary.medianRequest).toBe(EVIDENCE.pages.medianRequest);
    const real = read("data/evals/real-page-test.json").results as { naive: { accepted: boolean }; vigie: { tokens: number; newPriceQuotedAndVerified: boolean } }[];
    expect(real.length).toBe(EVIDENCE.real.pages);
    expect(real.filter((r) => !r.naive.accepted).length).toBe(EVIDENCE.real.onePromptRefused);
    expect((real as unknown as { rival: string; naive: { requestedTokens?: number } }[]).find((r) => r.rival === "FreshBooks")?.naive.requestedTokens).toBe(EVIDENCE.pages.freshbooksRequested);
    expect(Math.min(...real.map((r) => r.vigie.tokens))).toBe(EVIDENCE.real.vigieTokensMin);
    expect(Math.max(...real.map((r) => r.vigie.tokens))).toBe(EVIDENCE.real.vigieTokensMax);
    expect(real.filter((r) => r.vigie.newPriceQuotedAndVerified).length).toBe(EVIDENCE.real.vigieNewPriceVerified);
  });
});
