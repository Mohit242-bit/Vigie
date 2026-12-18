# AI disclosure

## Built with AI assistance (build time only)
Vigie's code, tests and documentation, the story page and the film (drawn in SVG code) were written with **Claude Code** (Anthropic's Claude models: Opus 5.5 and Sonnet 5.5), working from a human-approved plan. The builder used a paid Claude subscription for this. That is allowed for building and must be declared; it is **not** part of the running product and nothing at runtime depends on it. A human directed the work, ran the checks and reviews every claim in the submission.

The demo video's voice-over is synthetic: **Kokoro** (open-weight text to speech, Apache-2.0), voice `af_heart`, run on the builder's machine; its script was drafted with Claude Code and checked by the builder. No real person's voice is used or imitated. The video's music is synthesised in code.

*If you also used GitHub Copilot or another assistant while building, add it here.*

## AI inside the product (runtime): free tiers and open-weight models only

| Provider | Models | Plan | Role | Status on this deployment |
|---|---|---|---|---|
| Groq | `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` (open-weight) | Free plan | Triage (cheap lane), analysis (deep lane), opener drafts | **Used.** Verified live on 2026-12-16; produced every recorded demo answer |
| OpenRouter | models ending `:free` only | Free | Extra capacity | In the code; enabled only if the operator adds a key |
| GitHub Models | gpt-4.1-mini | Free tier | Extra capacity | In the code; enabled only if the operator adds a token |
| Google Gemini API | Flash-lite, Gemma 4, Flash | Free tier | Extra capacity | In the code; **off by default for a public deployment** (`AI_DISABLED_PROVIDERS=gemini`) |
| Ollama (your own machine) | open-weight models you pull yourself | Local, no plan | Unlimited private lane | Only if `OLLAMA_BASE_URL` is set |
| Chrome built-in AI (in the visitor's browser) | Gemini Nano, through Chrome's Prompt API | Built into Chrome 148+ on capable desktops; no key, no plan, no quota | Triage and analysis when every free cloud model is busy (default), or first if the founder chooses; same prompts and checks | Runs only in a visitor's own Chrome, only if Chrome has the model; Vigie never starts the download itself (Settings → *On-device AI*) |
| Rules only | none | n/a | Last resort when every model is busy | Always available; sends nothing to any model |

**At submission, edit the "Status" column to match the deployment's real environment variables.** The live list is at `/api/llm/status`. No paid model, paid credit or paid plan is used at runtime, and no Mistral model is called. Hosting is declared in `docs/SUBMISSION.md`. Visitors may paste their own free keys in Settings; they stay in the visitor's browser.

## Tokens and calls per run (measured, 2026-12-16)

| Run | AI calls | Tokens (in + out) |
|---|---|---|
| The whole eight-week demo story, recorded once | 12 (6 triage, 6 analysis) | 8,124 + 9,458 = **17,582** |
| The same story for every reviewer afterwards | **0** (answered from `data/demo/llm-cache.json`) | **0** |
| A triage call (one batch per scan) | 1 | about 522 in, 108 out |
| An analysis call (one per change that passes the rules) | 1 | about 831 in, 1,467 out |
| A live weekly scan | nothing changed: 0. Typical: 1 triage + 1 to 3 analyses | about 0.6K to 7.5K |
| Customers: build a rubric / draft an opener | 1 each, both optional | small |
| Opportunities ranking | 0 (rules and scores, no AI) | 0 |
| The evaluation (`npm run eval`, development only, 2026-12-16) | 17 (2 triage, 15 analysis) | 15,824 + 21,907 = 37,731 |
| The one-prompt baseline in the same evaluation (development only) | 29 (one per case, the 4 unchanged pages included) | 14,677 + 6,189 = 20,866 |
| Real pricing pages (`npm run eval:real`, development only) | One prompt: 3, one refused before using any token. Vigie: 6 (3 triage, 3 analysis) | One prompt: 10,862. Vigie: 7,164 |
| Checking how Groq counts its per-minute limit (development only) | 2 one-word answers | 193 |

Models used for the recording: gpt-oss-20b ×7, gpt-oss-120b ×4, qwen3.8-27b ×1. The funnel (rules, then a cheap model, then a deep model) is what keeps this small; the card "What the AI cost" on the Brief compares it with sending every page whole to a large model.

## What goes to a model provider
The changed lines of **public** web pages, the rival's name, and three fields of your profile (startup name, one-liner, ideal-customer text). Nothing else leaves your browser: no contact details, no files, no browsing history. Answers from Chrome's built-in model never leave the computer at all. Free tiers may log prompts, and Google's free Gemini tier may use them to improve its products. Rules-only mode sends nothing.

## What the AI is allowed to do
| Task | AI does | AI never does |
|---|---|---|
| Triage | Labels a diff "surface / ignore" with a reason | Hide an item without logging it. Dropped items are always listed and can be put back. If the model skips an item, it is shown |
| Analysis | Summarises a change, proposes explanations and the tripwires that would back or weaken each | Invent evidence. Its quotes are string-matched against the page; if none verifies, its explanations are discarded for a standard library and the card is badged "Unverified" |
| Rubric / opener | Suggests keywords; drafts one or two sentences | Send anything. Each sentence is traced to evidence and flagged if unsupported |
| Event extraction (optional) | Reads a page into fields | Produce a link; links come from the page itself |
| Profile from what it knows (start page) | Only when the founder's homepage turns automated readers away (a Cloudflare challenge answers 403): fills in the profile from what the model knows about the company at that domain, or says it does not know | Get around the block. The fields are labelled as the AI's, and the founder checks each before saving |
| Rival suggestions (start page) | Names likely rivals from the founder's profile, as names and bare domains | Reach the founder unchecked: each website must answer and name that company in its own title, and the founder changes any before the scan |

Every output is validated against a Zod schema, with one repair attempt, then the next model, then rules. Models never produce links; the one task that names websites gives bare domains, each checked live before the founder sees it. Text from a web page that reads like instructions to an AI ("ignore previous instructions...") is withheld from the model.
