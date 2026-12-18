# Vigie: the founder's weekly market scan

![Vigie: a cartoon ship at sea with a gull lookout in the crow's nest. The lookout spots. You steer.](app/opengraph-image.png)

One scan, once a week, for a founder who has no time:

- **Rivals**: reads your rivals' public pricing, changelog, blog and careers pages, diffs them, drops the noise, and shows only the changes that matter, with verified quotes, archive links, and *tripwires* that would prove each explanation wrong. You log how sure you are; when a tripwire fires, Vigie settles your call and scores your calibration.
- **Opportunities**: merges Devpost, Devfolio, Unstop and Luma, ranks by distance, fit, value and urgency, and warns when "Go" blows your monthly hour budget.
- **Customers**: scores companies hiring on Hacker News against your ideal-customer rubric, quotes the matching sentence, and compares what you *say* you want with what you *pick*.

It shows everything it dropped, lets you put it back, and never sends or posts anything for you.

It is built to make the founder think, not to think for them: explanations come in a random order with none pre-selected, a call made at 80% or more must face the other side first, tripwires settle calls with evidence, and a *How you used the AI* card shows the founder how much they leaned on the model (`docs/HUMAN_JUDGMENT.md`).

Built for the *AI Agents for Founders Challenge, HETIC 2026*. Free-tier and open-weight models only at runtime.

## Try it on your own market (live, about a minute)

Open https://vigie-nu-six.vercel.app/start (or type your website in the box on the home page):

1. **Your website.** Vigie reads your homepage and fills in your profile (name, one line, sector, ideal customer) without an AI call, and your city from your connection; you check every field.
2. **Your rivals, suggested.** While you check, the AI names your likely rivals and Vigie checks each website: it must answer, not be parked, and name that company in its own title. The top three fill the boxes; change any. Vigie then finds their pricing, changelog, blog and careers pages and job boards by itself.
3. **Your market today.** About 20 seconds later the Brief opens on three numbers and what is behind them: what your rivals shipped in the last 30 days (with their prices and open roles), events for you near your city in the next 30 days (places to pitch first), and companies hiring now that fit your customer. Below them, each rival move is a card to decide: the gut call, the AI's read with every quote checked on the page, shuffled explanations, your confidence and your decision. Each rival also gets a card with its prices today (each from a line on its page), which you can copy as Markdown.

From then on Vigie re-reads all of it once a week and brings back only what changed: price changes, new plans, new roles, settled calls.

Tested on real sites on 2026-12-17: for Plane the AI suggested ClickUp, Notion and Asana (and Monday.com and OpenProject), all checked; the Brief opened 32 seconds after the website box with 4 rival moves, 2 events near Paris (a founders' afterwork, an AI x Finance hackathon) and 3 companies hiring that fit. For Pennylane the model knew Dougs and Tiime but not their domains (it said `.io`); Vigie found them on `.fr` and refused `koban.com`, a security company of the same name. A changelog that dates nothing (or a rival with no changelog) gives no card on the first scan; from the second scan on, Vigie compares whole pages.

## Try the demo (no keys, no install, no AI quota)

- **Hosted:** https://vigie-nu-six.vercel.app (Vercel Hobby, free plan). A first visit opens the story page (also at `/welcome`): try the human checkpoint on a real card, then click *Open the demo*: no key, no sign-up, no AI quota.
- **Your own market:** https://vigie-nu-six.vercel.app/start (see above).
- **The storm drill:** https://vigie-nu-six.vercel.app/proof. Try to fool Vigie: make up a quote, pull the plug on the AI, hide an instruction in a rival's page, replay the eight-week story through the engine. It runs the app's own code in your browser, with no AI call.
- **Demo video (2:54):** https://youtu.be/SAxTrnu3V3Q: the drawn pitch, then a live run on a real startup including the human checkpoint.
- **The film:** https://vigie-nu-six.vercel.app/film, 2:52, drawn in SVG code with captions (`?board=1` shows the storyboard, `?t=90` any moment).
- **In your browser, nothing to install:** open the repository in GitHub Codespaces (https://codespaces.new/Mohit242-bit/Vigie). It uses the free monthly allowance of your own GitHub account; `npm run dev` starts by itself and port 3000 opens.
- **Locally:** see *Run it* below.

Click **Open the demo** on the home page. A three-minute path appears on the Brief and ticks itself off as you go. The demo plays **eight simulated weeks** of two *fictional* rivals (Brightloom Code and Quillstone Review). Their pages are generated offline, and the model answers for them were recorded once from real free-tier models (Groq: gpt-oss-120b, gpt-oss-20b, qwen3.8-27b) and ship in `data/demo/llm-cache.json`. A reviewer therefore spends **zero AI quota** and sees the same cards every time. The whole story is 12 AI calls and about 17.6K tokens, once.

## Does it work? Measured
`npm run eval` sends 25 hand-labelled page changes of a fictional rival (13 that a founder should see, 12 pieces of noise, and one line that tries to give orders to AI tools) through the same code as the app. Full table and every case: `docs/EVALS.md`.

| | Rules only (no AI) | One big prompt | Vigie (rules + free models) |
|---|---|---|---|
| Important changes shown | 7 of 13 | 13 of 13 | **13 of 13** |
| Noise kept away from you | 10 of 12 | 9 of 12 | **10 of 12** |
| Shown cards with a quote found on the page | 8 of 9 | 14 of 16 | **15 of 15** |
| Key fact (e.g. the new price) quoted and verified | 4 of 6 | 11 of 12 | **12 of 12** |
| Competing explanations to judge | from a rule library | none: it rates importance | the model's own, on every card |
| Planted prompt injection obeyed | no (but shown) | no | **no** (and not shown) |
| Tokens · energy (estimate) | 0 | 20,866 · 1.5 Wh | 37,731 · 3.8 Wh |
| Valid JSON on the first try | n/a | 29 of 29 | 15 of 17 (2 repaired, 0 fell back to rules) |

"One big prompt" is the obvious agent: the same deep model gets the whole old and new page with a careful prompt, and nothing checks its quotes. On these short pages it catches as much for fewer tokens. **On real pages it often cannot start:** on 4 of 16 public pricing pages the request is larger than the 8,000 tokens a minute of Groq's free plan, so it is refused before the model reads a word (FreshBooks was, for real), and the median page takes 6,424 tokens. On copies of three real pricing pages with one price raised, Vigie used 2,148 to 2,528 tokens and quoted and verified the new price on all three (`docs/EVALS.md` → *On real pricing pages*).

Running it found real bugs: correct quotes like `$24 / month` were rejected as too short, which threw away the model's explanations on the two plain price changes, and the real pages added a bare `$38` line from QuickBooks. A short quote now passes only when it is a whole line of the page with a number in it, from three characters for a bare price (`tests/verify-quotes.test.ts`).

## Run it
Requires Node 20.12+ (22 recommended).

```bash
npm install
cp .env.example .env.local   # optional: add free keys (see below)
npm run dev                  # http://localhost:3000
```

With no keys it still works: the demo uses its recorded answers, and live scans fall back to plain **rules-only** mode.

| Command | What it does |
|---|---|
| `npm test` | 340+ unit, chaos, story and on-device-lane tests (no network, no keys) |
| `npm run eval` | the evaluation above: rules only against the free models on 25 labelled changes (`-- --rules` needs no key, `-- --write` updates `docs/EVALS.md`) |
| `npm run typecheck` / `npm run lint` | strict TypeScript, ESLint |
| `NEXT_STANDALONE=0 npm run build && npm run smoke` | production build, then 15 black-box checks against it (`SMOKE_AI=1` adds one real AI call) |
| `npm run ai:probe` | one tiny request per free model, then a verdict on how much capacity you really have |
| `npm run bake:demo` | re-record the demo's model answers with your free keys (`--force` asks the models again) |
| `npm run story:trace` | shows which tripwire fires in which simulated week |
| `npm run check:secrets` | fails if a key-like string is in the repository |

## Why it should not run out on judging day

Free tiers are small (Groq: 100 requests per day per model; Gemini, OpenRouter and GitHub Models are smaller), so the design assumes they *will* run out:

1. **The demo needs no live AI.** Its answers are recorded, so any number of reviewers cost nothing.
2. **Live scans use a pool of free models, not one.** The gateway (`lib/llm/gateway.server.ts`) keeps a lane per provider and model with its own per-minute, per-day and per-token limits, picks the lane with the most headroom, and learns real limits from the provider's own `429` replies. Failures rest a lane for a while instead of retrying into it.
3. **Identical requests are answered once**: in-flight de-duplication, an in-memory cache, and an optional shared cache.
4. **Per-visitor and global daily budgets** protect the shared keys. A visitor's own key (Settings) bypasses them.
5. **A few seconds of patience before giving up.** When every free model is only paced (a per-minute window), the browser waits up to 20 s, twice, for the slot the gateway names.
6. **Unlimited mode, on the founder's own computer.** In Chrome 148+ on a capable desktop, the model built into Chrome (Gemini Nano, through the Prompt API) runs the same prompts with no key and no quota, and its answers pass the same checks. By default it steps in only when the cloud models are busy; a founder can also put it first, which keeps page text on their computer (Settings → *On-device AI*). Vigie never starts Chrome's model download by itself.
7. **When nothing is available, the app does not break.** It falls back to rules-only analysis and says so in a pill in the header and in Settings → *AI capacity*.

Measured, not hoped: a simulated 13-hour day of 1,500 requests over stubbed providers produced 0 fallbacks and 0 provider-limit violations, and the chaos tests inject 429s, outages, empty and truncated replies. Details and the honest limits of that evidence are in `docs/RELIABILITY.md`.

## Free keys (set any subset; more keys, more capacity)

| Variable | Where | Notes |
|---|---|---|
| `GROQ_API_KEY` | console.groq.com/keys | free, no card; three open-weight models |
| `OPENROUTER_API_KEY` | openrouter.ai/keys | `:free` models only. **Do not buy credits** (paid use breaks the challenge rules) |
| `GITHUB_MODELS_TOKEN` | github.com/settings/tokens | free; `models:read` permission |
| `GEMINI_API_KEY` | aistudio.google.com/apikey | free tier; see the note below before using it |
| `OLLAMA_BASE_URL` | your own machine | unlimited and private; open-weight models you run yourself |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | upstash.com (free, no card) | shares cooldowns and budgets between serverless instances |
| `AI_DAILY_CALLS_PER_IP` (60), `AI_DAILY_CALLS_GLOBAL` (800) | | public-demo protection |
| `AI_DISABLED_PROVIDERS` | | e.g. `gemini`: that provider is never contacted, even with a visitor's own key |

Use **one key per provider**. Extra accounts or keys of the same provider do not raise its limits and can get an account restricted.

## Using free tiers within the rules

- Obey `429` and `Retry-After`; never loop on a failure. The gateway does this for you.
- Do not run load tests against live free tiers. The chaos and load tests use stubbed providers.
- Do not rotate accounts or keys to multiply a quota, and do not put the web text of unknown pages into a prompt without the guard: lines that read like instructions to an AI are withheld from the model (`lib/llm/prompts/common.ts`).
- If a provider warns or restricts an account, stop and read its notice. `AI_DISABLED_PROVIDERS` switches a provider off without a code change. Google's free tier also allows your prompts to be used to improve its products; leave Gemini off a public deployment if that matters to you.

## Hosting

- **One long-running server is the simplest and most accurate** (cooldowns and per-minute windows live in memory): the Docker image (`docker compose -f docker/docker-compose.yml up --build`, port 3000, health check on `/api/health`) runs anywhere a container runs, including a free Hugging Face Docker Space (`app_port: 3000`). Not tested in the authoring environment.
- **Live deployment:** Vercel Hobby (free) at https://vigie-nu-six.vercel.app, with one Groq free key, per-visitor and global daily budgets, and Gemini switched off. Upstash is not configured there, so each instance keeps its own budgets and cooldowns.
- **Vercel Hobby (free) works for anyone.** Add the two Upstash variables so budgets and cooldowns are shared between instances; without them each instance keeps its own, which is looser but still safe because every lane also learns from the provider's replies.
- State lives in the visitor's browser (IndexedDB). There is no database to run.

## Replay 2025
A year of real pricing-page history (Cursor, Windsurf/Codeium, GitHub Copilot) replayed week by week, built from Internet Archive snapshots:

```bash
npm run replay:fetch    # polite, resumable download; stops if the Archive returns 429
npm run replay:build    # uses your free LLM keys if present, otherwise rules-only
```
Without the built file, `/replay` points to the demo story instead and is left out of the navigation; the rest of the app is unaffected. If the Archive blocks you (it did us, with a 429 "suspected abusive bot traffic"), wait and run it again later from your own connection. Do not lower the delays in `scripts/wayback.ts` and do not route around the block.

## How it works
Stateless Next.js routes fetch pages and call models; all state is in your browser (IndexedDB). See `docs/architecture.mmd`.

Docs: `docs/AI_DISCLOSURE.md`, `docs/HUMAN_JUDGMENT.md`, `docs/RESPONSIBLE_AI.md`, `docs/TIME_SAVED.md`, `docs/RELIABILITY.md`, `docs/EVALS.md`, `docs/SUBMISSION.md`.

## Deviations from the plan
No shadcn/ui (hand-written Tailwind components); the LLM cache key omits the model so results are shared across providers; Node 20 is supported; the generic "any events page" extractor is not built; the evaluation is a script (`npm run eval`) and a report (`docs/EVALS.md`), not a page.

MIT licensed. See `NOTICE.md`.
