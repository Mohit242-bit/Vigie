// The headline numbers the website and the film quote. They come from `npm run eval -- --write`, `npm run pages:measure` and
// `npm run eval:real` (data/evals/*.json); tests/evidence.test.ts fails if they drift from those files.
export const EVIDENCE = {
  /** docs/EVALS.md: 25 hand-labelled changes of a fictional rival, 13 of them material. */
  eval: { cases: 25, material: 13, rulesCaught: 7, onePromptCaught: 13, vigieCaught: 13, vigieCards: 15, vigieCardsVerified: 15, onePromptQuotes: 21, onePromptQuotesOffPage: 2, injectionObeyed: false, onePromptTokens: 20866, vigieTokens: 37731 },
  /** data/evals/page-sizes.json: 16 real public pricing pages readable without JavaScript. */
  pages: { read: 16, medianTokens: 3081, medianRequest: 6424, refused: 4, freeTpm: 8000, freshbooksRequested: 8987 },
  /** data/evals/real-page-test.json: FreshBooks, Xero, QuickBooks with one price raised in a copy. */
  real: { pages: 3, onePromptRefused: 1, vigieTokensMin: 2148, vigieTokensMax: 2528, vigieNewPriceVerified: 3 },
  /** README: the demo story's recorded answers (12 calls, about 17.6K tokens, once). */
  demo: { calls: 12, wh: 1.7, ledMinutes: 10 },
} as const;

/** The evaluation table on the landing page: rules only, one big prompt, Vigie. tests/evidence.test.ts rebuilds it from the run. */
export const EVAL_TABLE: [string, string, string, string][] = [
  ["Important changes shown", "7 of 13", "13 of 13", "13 of 13"],
  ["Noise kept away from you", "10 of 12", "9 of 12", "10 of 12"],
  ["Shown cards with a quote found on the page", "8 of 9", "14 of 16", "15 of 15"],
  ["Key fact (e.g. the new price) quoted and verified", "4 of 6", "11 of 12", "12 of 12"],
  ["Competing explanations to judge", "from a rule library", "none: it rates importance", "the model's own, on every card"],
  ["Prompt injection obeyed", "no", "no", "no"],
  ["Tokens · energy (estimate)", "0", "20,866 · 1.5 Wh", "37,731 · 3.8 Wh"],
  ["Median wait per model call", "–", "1.1 s", "3.4 s"],
];
