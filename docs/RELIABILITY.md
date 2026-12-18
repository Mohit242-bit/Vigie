# Reliability: what we tested, what we did not

Free AI tiers are small and they change. Vigie is built on the assumption that they **will** run out, and that a reviewer will open the link at a bad moment. This page says what protects against that, the evidence for each claim, and where the evidence stops.

## 1. Capacity, in numbers

Free-tier limits were read from the providers' own pages on 2026-12-16 and may change: [Groq](https://console.groq.com/docs/rate-limits), [Gemini API](https://aistudio.google.com/docs/rate-limits.md), [OpenRouter](https://openrouter.ai/docs/api_reference/limits), [GitHub Models](https://docs.github.com/en/github-models). Each lane in `lib/llm/lanes.ts` is set **below** the published limit so it stops itself before the provider has to.

| Provider (free plan) | Lanes | Soft limit per lane | Calls a day, roughly |
|---|---|---|---|
| Groq | gpt-oss-120b, gpt-oss-20b, qwen3.8-27b | 10 per minute, 95 per day, 7.2K tokens per minute | 285 |
| OpenRouter `:free` | gpt-oss-120b, Llama 3.3 70B, Gemma | 15 per minute, 45 per day shared by the whole account | 45 |
| GitHub Models | gpt-4.1-mini | 10 per minute, 40 per day | 40 |
| Gemini (optional, can be switched off) | Flash-lite, Gemma, Flash | 4–25 per minute | up to a few hundred |
| Ollama (your own machine) | open-weight models | none | unlimited |

Demand is small. The **demo workspace needs 0 live calls** (its answers are recorded). A live weekly scan is one cheap triage call plus one analysis call per change that passes the rules, so **1–4 calls** a scan. A reviewer who runs five live scans uses about 15 calls; Groq alone covers that for roughly 19 such reviewers a day, and the other providers add to it. What the deployment really has is shown at *Settings → AI capacity* and at `/api/llm/status`.

## 2. What happens when something goes wrong

Each row is a test that injects the failure with stubbed providers. They are in `tests/gateway.test.ts` (16), `tests/gateway-chaos.test.ts` (46) and `tests/limits.test.ts` (17).

| Failure | What Vigie does |
|---|---|
| A model returns `429` (per minute) | Rests that lane for the time the provider asked, sends the next request to another lane, brings the lane back afterwards |
| A model's daily budget is spent | Rests only that model; its siblings keep serving. OpenRouter's account-wide cap rests every `:free` lane at once |
| `401`, `402`, `403`, `404` | Switches off the provider (key or credit) or parks the lane (model removed) for hours; the others keep serving |
| `5xx` or a network error | One retry, then the next lane; repeated failures trip a circuit breaker. A timeout is not retried |
| Invalid JSON, wrong fields, empty reply | One repair call, then the next lane; two bad runs park the lane |
| Reply cut off (`finish_reason=length`) | Retried once with double the token budget |
| A model rejects the system role, JSON mode or `reasoning_effort` | Learns it, adapts the request, remembers |
| A request too big for a small window (Groq ~8K tokens a minute) | Never sent to that lane; an oversized triage batch is split in two and merged |
| A burst of identical requests | One upstream call is shared (single flight), then served from cache |
| A visitor or the whole site spends its daily budget | Shared keys stop for that visitor or for everyone; a visitor's own key still works |
| The shared store (Upstash) is down | State falls back to this process; requests keep being served |
| Every lane only paced for a few seconds | The browser waits up to 20 s, twice, for the slot the gateway names (`retryAfterSec`), then uses rules |
| Every cloud lane busy, and Chrome's built-in model is ready | The same prompts run on the founder's computer; the answer passes the same schema check (one repair) and quote checks; a triage batch too big for its context is split in halves |
| **Every lane busy or down** | Answers in milliseconds with a rules-only analysis and says when to come back. The header pill and the Rivals page say so. The app never hard-fails |

## 3. Evidence

- **416 automated tests in 46 files pass** (`npm test`, no network, no keys), including the chaos, load, story and on-device-lane tests.
- **Test it yourself: the storm drill.** `/proof` runs the app's own quote check (type a made-up quote), the rules fallback (the week-2 card built with zero AI calls), the injection filter (the evaluation's planted attack, or your own) and an eight-week replay of the demo story through the change engine (9 checks), in the reviewer's browser with no AI call and no network. `tests/proof.test.ts` keeps each drill's claim true.
- **Evaluation against labelled cases.** `npm run eval`: on 25 hand-labelled changes the funnel with free models showed 13 of 13 material changes (rules alone: 7 of 13), kept 10 of 12 pieces of noise away, verified a quote on 15 of 15 cards, quoted the key fact in 12 of 12, and neither showed nor obeyed a planted prompt injection. 15 of 17 model answers were valid JSON on the first try, 2 after one repair. Details: `docs/EVALS.md`.
- **Load.** A simulated 13-hour day of 1,500 requests over stubbed providers produced no fallback and **no provider-limit violation**; Groq alone survives a burst of concurrent users by degrading to rules, never by erroring or exceeding 10 requests a minute (`describe("load: stays inside the real free-tier limits")`).
- **Real provider, today.** `npm run ai:probe` with a free Groq key on 2026-12-16: 3 of 3 lanes answered (0.2–0.6 s). The demo's 12 recorded answers came from those three models.
- **The demo is checked against the recorded answers.** `tests/demo-baked-real.test.ts` replays the whole eight-week story from the shipped `data/demo/llm-cache.json` with no provider and no network: every AI step is served from the file, three payoffs happen (tripwires fire in scans 5, 7 and 8), three calls settle and the calibration meter appears. `tests/demo-bake-stability.test.ts` shows that whatever a reviewer decides, the AI steps do not change.
- **Black-box smoke test.** `npm run smoke` boots nothing itself and runs 23 checks against a running server (13 pages render, friendly 404, security headers, `/api/health`, `/api/llm/status` without secrets, malformed `/api/llm` input refused, SSRF refusals). All checks passed against the live Vercel deployment on 2026-12-16 (then 15 checks, with one real AI call, `SMOKE_AI=1`) and again on 2026-12-18 (23 checks).
- **Security and hygiene.** Strict TypeScript and ESLint with no errors; `npm run check:secrets`; the client IP is read from the proxy headers in a way a visitor cannot spoof; an AI provider can be switched off without a deploy (`AI_DISABLED_PROVIDERS`).

## 4. Found by running it for real (and fixed)

Running it against real models and real pages found these, which stubs had hidden:

1. **Pacing.** The eighth week failed the first time: all three Groq lanes were inside their per-minute token window. The gateway behaved correctly (it paced, it did not hammer), and the recording script now waits for a free slot instead of giving up.
2. **Quote checking.** The prompts show the model changed lines joined with a `⏎` marker, and two models copied the marker into their quotes. Vigie rejected those quotes as "not found" and fell back to its standard hypotheses, which is the safe behaviour, but it threw away correct answers. The verifier now accepts a quote whose pieces are each verbatim and in order, and still rejects an invented, reordered or non-adjacent one (`tests/verify-quotes.test.ts`).

3. **Short price lines.** The evaluation showed correct quotes such as `$24 / month` failing the verifier's 12-character minimum, so the two plain price changes lost the model's explanations. A short quote now passes when it is a whole line of the page with a number in it; fragments such as `$24` still fail (`tests/verify-quotes.test.ts`, `tests/pipeline.test.ts`).
4. **Bursts.** Fifteen analyses in a row ran into Groq's tokens-per-minute window, and eleven fell back to rules. A weekly scan rarely does that, but the browser now waits up to 20 s, twice, for a free slot, and the evaluation waits like a patient user and reports how long.
5. **A first scan with nothing to show.** A founder who added real rivals saw nothing until the next week: a change needs a "before". Changelogs date their own entries, so the first scan now treats what a changelog (or, failing that, a blog) dates in the last 30 days as the change, against the same page without those entries; price signals are switched off for it because removing entries shifts plan labels. On 2026-12-17 this gave a real card on 8 of 10 changelogs tried (Linear, Cursor, Supabase, PostHog, Notion, Figma, Resend, Framer; not GitHub's or Slack's, which do not date entries in headings). English and French dates are read (`tests/first-scan.test.ts`). The Internet Archive would have given a true "before", but it answered our server with HTTP 429 the same day, so Vigie does not depend on it.
6. **Spaces before punctuation.** Page text keeps the gap an inline tag leaves ("Linear Documents , a simple way"), and a model quoting it writes "Linear Documents, a simple way". On a real run the card lost its quotes and was marked unverified. Matching now ignores a space before punctuation on both sides; a quote with a different word still fails (`tests/first-scan.test.ts`).
7. **French pages.** Page discovery tried only English paths, so it missed Qonto's and Indy's pricing pages; it now tries `/tarifs`, `/fr/tarifs`, `/nouveautes` and localised paths when the English ones find nothing, all at once so a slow site cannot run past the time limit. A French price line with two amounts ("108 € HT pour un an, ou 12 € HT par mois") is shown as written on the rival card instead of being guessed.
8. **Rivals named, domains guessed.** Asked for a French accounting app's rivals, the model named the right companies (Dougs, Tiime) but gave `.io` domains that are not theirs (one was a blank WordPress site). Each suggested website is now checked: it must answer, not be parked or a placeholder, not redirect to another company (sendgrid.com answers as twilio.com), and name that company in its own title. When the model's domain fails, the name is tried on the founder's own ending and common ones at the same time; a guessed domain must also share a topic with what the rival is said to do, which refused `koban.com`, a security company of the same name as an invoicing app (`tests/rival-suggest.test.ts`).
9. **A customer checklist that matched nobody.** The checklist the AI built from a founder's own words asked for phrases job posts never use ("10-200 people", "plan sprints"): 0 of 209 December posts fit. The prompt now says what a hiring post shows (roles, tools, stage, industry, remote), and a company fits when it matches two of the checklist's signals, or 40% of its weight as before. Measured on the same 209 posts: an email API went from 0 to 68 companies with two signals or more, Plane's narrow description from 0 to 3.
10. **Events from the wrong city.** A city with no Luma page answered 404, which counted as an outage, so the demo's saved Bengaluru events were shown instead. A 404 now means no events there, and each founder reads the nearest Luma city page within 400 km (Pune reads Mumbai's).
11. **A slow listing held the first look.** On a fresh server the events call read Devpost's 17 pages one by one (8 s), and once hung past 90 s while Devpost was slow, so the Brief's events tile waited. Now Devpost's pages are read four at a time, each listing has 9 s before its saved copy is used (with a warning), the start page asks for events and hiring posts while the founder picks rivals, and the CDN keeps both public lists (`CDN-Cache-Control`; browsers still get `no-store`) (`tests/listings-speed.test.ts`).
12. **Bare prices.** On QuickBooks' real pricing page a price is a bare `$38` line. The short-quote rule wanted four characters, so a correct quote of the new price failed and the card would have lost the model's explanations. A bare currency price now counts from three characters when it is a whole line; `$24` cut out of a longer line still fails (`tests/verify-quotes.test.ts`).

## 5. What we have not verified

- **Only Groq has been exercised with a live key.** The OpenRouter, GitHub Models and Gemini lanes are covered by stubbed tests and discover their models at run time, but nobody on the team has called them for real. Their model names and limits may differ from what we configured; the gateway learns from the first replies, and `npm run ai:probe` tells an operator the truth in a minute.
- **Serverless hosting is looser.** Per-minute windows live in each instance's memory. Upstash makes cooldowns and budgets shared, but the Upstash path has only been tested against a stub.
- **The Docker image and the GitHub Actions workflow have not been run** in the authoring environment.
- **The on-device lane has not answered on real hardware yet.** Its code is tested against a simulated Prompt API, and its detection against a real Chrome 156, which reported the model unavailable on our laptop (integrated GPU).
- **Free tiers change without notice.** The probe and the capacity panel exist for that reason.
- **Rules-only mode is plain on purpose.** When no model is available the analysis is a standard library of explanations, badged as such. It keeps the app useful; it is not a substitute for a model.
