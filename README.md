<div align="center">

<img src="app/opengraph-image.png" alt="Vigie: a cartoon ship at sea with a gull lookout in the crow's nest. The lookout spots. You steer." width="760">

# Vigie

### The lookout spots. You steer.

**A weekly market scan for founders who have no time.** It reads your rivals' public pages, ranks the events worth your hours and finds companies that fit your customer, then shows only what changed, with proof. Every claim is checked against the page. Every decision stays yours.

[![CI](https://github.com/Mohit242-bit/Vigie/actions/workflows/ci.yml/badge.svg)](https://github.com/Mohit242-bit/Vigie/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-416%20passing-2e7d32?style=flat-square)
![Smoke](https://img.shields.io/badge/live%20smoke%20checks-23%2F23-2e7d32?style=flat-square)
![Licence](https://img.shields.io/badge/licence-MIT-1b2a41?style=flat-square)
![Runtime AI](https://img.shields.io/badge/runtime%20AI-free%20models%20only-c8963e?style=flat-square)
![Privacy](https://img.shields.io/badge/your%20data-stays%20in%20your%20browser-1b2a41?style=flat-square)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-0f172a?style=flat-square&logo=tailwindcss&logoColor=38bdf8)
![Zod](https://img.shields.io/badge/Zod-4-3068b7?style=flat-square)
![Dexie](https://img.shields.io/badge/Dexie-IndexedDB-1b2a41?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-4-6e9f18?style=flat-square&logo=vitest&logoColor=white)

[**Live site**](https://vigie-nu-six.vercel.app) · [**Deploy your own**](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FMohit242-bit%2FVigie&env=GROQ_API_KEY&envDescription=A%20free%20Groq%20key%20turns%20on%20live%20AI.%20Leave%20it%20empty%20for%20rules-only%20mode.&envLink=https%3A%2F%2Fconsole.groq.com%2Fkeys) · [**Demo video, 2:54**](https://youtu.be/SAxTrnu3V3Q) · [**Devpost**](https://devpost.com/software/vigie-2lz65h) · [**Storm drill**](https://vigie-nu-six.vercel.app/proof) · [**Docs**](#documentation)

*Built for the AI Agents for Founders Challenge, HETIC 2026.*

</div>

---

## At a glance

| | Vigie in short |
|---|---|
| **For** | A founder or a small team that cannot afford to watch the market every day |
| **What it does** | Once a week it reads your rivals' public pages, ranks events by fit and distance, and finds companies hiring who match your customer. It drops the noise and brings back only what changed |
| **How it earns trust** | Every quote is matched word for word against the page, or the card says *Unverified*. Every explanation is a hypothesis with *tripwires* that would prove it wrong |
| **Where the human decides** | Who your rivals are, whether a change matters, why the rival did it, how sure you are, and what to do. You log a gut call first; tripwires settle your calls later; the app scores you and the AI |
| **What it never does** | Send, post, apply, spend money or rank people. It drafts; you send |
| **AI at runtime** | Free plans and open-weight models only. If they are busy it steps down to Chrome's built-in model, then to plain rules, so it never goes dark |
| **Your data** | Stays in your browser (IndexedDB). The server is stateless and keeps nothing about you |

## Contents

[Why](#why-vigie) · [Try it](#try-it-in-five-minutes) · [Three lenses](#three-lenses-one-weekly-scan) · [How it works](#how-it-works) · [Parts we built](#what-we-built-part-by-part) · [Built with](#built-with) · [AI in the product](#ai-in-the-product) · [Human judgment](#human-judgment-by-design) · [Measured](#measured-not-claimed) · [Run it](#run-it-yourself) · [Quality gates](#quality-gates) · [Repository map](#repository-map) · [Documentation](#documentation) · [Responsible AI](#responsible-ai-and-known-limits) · [Roadmap](#roadmap) · [Credits](#credits-and-licence)

---

## Why Vigie

A founder's market moves every week: a rival raises a price, ships a plan, opens ten roles. Most tools for this either bury you in alerts or hand you a confident AI paragraph you cannot check. Vigie is built around the opposite idea: **the agent reads, filters and proposes; the human thinks and decides.**

| | Without Vigie | With Vigie |
|---|---|---|
| **Rivals** | Open a dozen pages every week and squint at what changed | One click. Only the changes that matter, each with a verified quote and an archive link |
| **Can I trust the AI?** | A fluent verdict with no way to check it | Every quote is string-matched against the page. No match, no trust: the card says *Unverified* |
| **Why did they do it?** | You guess, and the first idea sticks | Competing explanations in a random order, none pre-selected, each with tripwires that would prove it wrong |
| **Events** | Four sites, four formats | One ranked list by distance, fit, value and urgency, with a warning when "Go" blows your hour budget |
| **Customers** | Skim hundreds of hiring posts | The best matches with the matching sentence quoted |
| **Learning** | Nothing tells you whether your calls were any good | You log how sure you are; tripwires settle the call; you see your calibration and how often you just followed the AI |
| **Time** | About 2.5 to 3 hours a week (our estimate) | About 15 to 25 minutes (our estimate; the baseline is not a study, see [Measured](#measured-not-claimed)) |

---

## Try it in five minutes

No install, no key, no sign-up. The demo spends **zero** AI quota: its answers were recorded once.

| Step | Open | You should see | Time |
|---|---|---|---|
| 1 | [The story page](https://vigie-nu-six.vercel.app/welcome) | A real recorded card. Make your gut call, pick an explanation, say how sure you are | 1 min |
| 2 | **Open the demo** on the home page, or [/demo](https://vigie-nu-six.vercel.app/demo) | Eight simulated weeks of two fictional rivals. A three-minute path on the Brief ticks itself off | 3 min |
| 3 | [/start](https://vigie-nu-six.vercel.app/start) with your own website | Your profile, your rivals (each checked), and *your market today* in about a minute | 1 min |
| 4 | [/proof](https://vigie-nu-six.vercel.app/proof), the storm drill | Try to fool it: invent a quote, pull the plug on the AI, hide an instruction in a page, replay eight weeks. It runs the app's own code in your browser, with no AI call | 2 min |
| 5 | [The video](https://youtu.be/SAxTrnu3V3Q) | The pitch drawn in code, then a live run on a real startup, including the human checkpoint | 2:54 |

**A live run on a real startup.** Plane's website, on the hosted site, 18 Dec 2026, no sign-up. Nothing was typed in except the web address, the city and one line about the customer.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screens/live-1-your-site.png" alt="Scan your market, step 1: Vigie read Plane's homepage into a startup name, sector tags, a one-line description, an ideal customer and a home city, all editable" width="100%"><br><sub><b>1.</b> Vigie reads the homepage into a profile. You check every field.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/live-2-your-rivals.png" alt="Scan your market, step 2: the AI suggested ClickUp, Notion and Linear, each with a description read from its own site, and Asana and OpenProject as extras" width="100%"><br><sub><b>2.</b> The AI suggests rivals. Each site is opened and checked.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/live-3-your-market-today.png" alt="Your market today: 6 rival moves in the last 30 days, 2 events near Paris, 5 companies hiring that fit, and a first scan that took 76 seconds" width="100%"><br><sub><b>3.</b> Your market today: rival moves, events near you, companies hiring that fit.</sub></td>
</tr>
</table>

Results vary from run to run. The customer match uses a checklist that a small model writes from your ideal-customer line: this run matched 5 companies, and two other live runs on the same input matched none.

<details>
<summary><b>What a real run looked like</b> (live site, 17 Dec 2026)</summary>

| Input | What happened |
|---|---|
| Plane's website | The AI suggested ClickUp, Notion and Asana (plus Monday.com and OpenProject); every site was checked. The Brief opened 32 seconds after the website box, with 4 rival moves, 2 events near Paris and 3 companies hiring that fit |
| Pennylane's website | The model knew Dougs and Tiime but guessed `.io` domains. Vigie found them on `.fr`, and refused `koban.com`, a security company with the same name as an invoicing app |
| A rival with no dated changelog | No card on the first scan (a change needs a "before"). From the second scan on, Vigie compares whole pages |

</details>

<details>
<summary><b>Other ways in</b></summary>

- **Film:** [/film](https://vigie-nu-six.vercel.app/film), 2:52, drawn in SVG code with captions (`?board=1` shows the storyboard, `?t=90` any moment). The pitch alone is at `/film/pitch`.
- **In your browser, nothing to install:** [open the repository in GitHub Codespaces](https://codespaces.new/Mohit242-bit/Vigie). It uses your own free monthly allowance, runs `npm run dev` by itself and opens port 3000.
- **Locally:** see [Run it yourself](#run-it-yourself).

</details>

---

## Where to look for each judging criterion

| Criterion (weight) | Where to look |
|---|---|
| **Business value and time saved** (25%) | [Time saved](#time-saved) and [`docs/TIME_SAVED.md`](docs/TIME_SAVED.md): the estimate with its assumptions, a measured card in the app, and an hour-budget warning for events |
| **Human judgment by design** (20%) | [The human checkpoint](#the-human-checkpoint), [`docs/HUMAN_JUDGMENT.md`](docs/HUMAN_JUDGMENT.md), and the [story page](https://vigie-nu-six.vercel.app/welcome), where you try it on a real card in a minute |
| **Agent design and reliability** (20%) | [The funnel](#the-weekly-scan-as-a-funnel), [the gateway](#the-model-gateway), [the evaluation](#the-evaluation), 416 tests, and the [storm drill](https://vigie-nu-six.vercel.app/proof) |
| **Frugality and accessibility** (15%) | Free models only, a recorded demo that costs 0 quota, the *What the AI cost* card, and the [fallback staircase](#it-never-goes-dark) down to Chrome's built-in model and plain rules |
| **User experience** (10%) | [/start](https://vigie-nu-six.vercel.app/start): your website in, your market in about a minute. The three-minute path on the Brief; plain-language states |
| **Documentation and responsible AI** (10%) | [Documentation](#documentation), [Responsible AI](#responsible-ai-and-known-limits), and the AI disclosure in [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md) |

---

## Three lenses, one weekly scan

<table>
<tr>
<td width="33%" valign="top">

**Rivals**<br>
<sub>What did they change, and why?</sub>

<img src="docs/screens/demo-rivals.png" alt="The Rivals page of the demo workspace: two fictional rivals with their prices today and recent moves" width="100%">

</td>
<td width="33%" valign="top">

**Events**<br>
<sub>Which are worth my hours?</sub>

<img src="docs/screens/demo-events.png" alt="The Events page: ranked hackathons and meetups with distance, fit and an hour-budget warning" width="100%">

</td>
<td width="33%" valign="top">

**Customers**<br>
<sub>Who should I talk to?</sub>

<img src="docs/screens/demo-customers.png" alt="The Customers page: companies hiring on Hacker News scored against the founder's rubric, with the matching sentence quoted" width="100%">

</td>
</tr>
</table>

| | Rivals | Events | Customers |
|---|---|---|---|
| **Reads** | Pricing, changelog, blog and careers pages, plus Greenhouse, Lever and Ashby job boards | Devpost, Devfolio, Unstop and Luma listings | The monthly Hacker News "Who is hiring?" thread, at company level |
| **Shows** | Cards with verified quotes, archive links, competing explanations and tripwires. A card of each rival's prices today, copyable as Markdown | One ranked list by distance, fit, value and urgency. An `.ics` export | Companies that fit your rubric, with the matching sentence quoted. What you *say* you want against what you *pick* |
| **You decide** | Act, keep watching or ignore, and how sure you are | Go, maybe or skip, against a monthly hour budget | Good fit or not a fit. The rubric is yours to change |
| **Never** | Sends or posts anything | Applies for you | Contacts anyone. Openers are drafts you send yourself |

Everything the filters dropped is listed in the **Decision log** with a reason and a *Put back* button. A silent filter is a hidden decision.

---

## How it works

### The architecture

State lives in your browser. The server is a thin, stateless set of routes that fetch public pages and call free models. Numbers on the diagram follow one weekly scan.

![Vigie architecture: your browser holds the pages, the scan orchestrator, the human checkpoint and a local database; a stateless server holds the guarded routes and the model gateway; the gateway calls free models; a build, test and ship strip runs from GitHub through CI and Vercel to the live site](docs/images/architecture.png)

| Design rule | What it means in the code |
|---|---|
| **Local first** | Seventeen Dexie tables in IndexedDB hold the profile, snapshots, changes, decisions, tripwires and calls. There is no database to run (`lib/db.ts`) |
| **Stateless server** | Routes fetch, validate and relay. They keep nothing about you (`app/api/*`) |
| **Free models only** | Every lane is an open-weight model or a free plan. Hosting is on Vercel's free plan too |
| **Never hard-fail** | When every model is spent the gateway returns a rules-only answer and says so (`lib/llm/gateway.server.ts`, `lib/llm/rules.ts`) |
| **Evidence or it does not count** | Every quote is checked against the page (`lib/engine/verify.ts`) |
| **The human decides** | Nothing is sent, posted or applied. Every decision is logged, and settled by evidence later |

### The weekly scan, as a funnel

Pages are cheap to read and thinking is expensive, so each stage costs more than the last and the costly model only sees what matters.

![The weekly scan as a funnel: read and hash, rules, triage with a cheap free model, analysis with a deeper free model, quote verification, then you decide. On 25 labelled changes: 1 dropped by rules, 9 by triage, 15 cards shown, all 15 with a verified quote](docs/images/weekly-funnel.png)

| Stage | What it does | AI? | Code |
|---|---|---|---|
| **1 Read** | Fetches each page politely, hashes it, compares with last week. An unchanged page stops here: 0 calls, 0 tokens | No | `lib/engine/fetch.server.ts`, `lib/engine/diff.ts` |
| **2 Rules** | Line diff, price and job-count signals, a pre-score. Noise such as dates, footers and wording is dropped and logged | No | `lib/engine/prescore.ts`, `lib/rivals/pipeline.ts` |
| **3 Triage** | A cheap free model reads the changed lines, 15 at a time, and says whether a founder should care. It fails open: if the model skips an item, the item is shown | Free model | `lib/llm/prompts/triage.ts`, `lib/run/scan.ts` |
| **4 Analyse** | A deeper free model writes what changed, two or three competing explanations, and the tripwires that would back or weaken each | Free model | `lib/llm/prompts/analyze.ts` |
| **5 Verify** | Every quote must appear word for word on the page. If none does, the explanations are replaced by a standard library and the card is badged *Unverified* | No | `lib/engine/verify.ts` |
| **6 You decide** | The human checkpoint (below) | You | `components/rivals/ChangeCard.tsx` |

### The human checkpoint

The AI proposes. You decide. Then the app keeps score of both of you.

![The human checkpoint in five steps: your gut call before the AI's wording, shuffled competing explanations, how sure you are, a devil's advocate at 80 percent or more, and your decision. Then the decision log, tripwires that settle the call, and your scores](docs/images/human-checkpoint.png)

| Step | What you see | Why it is there |
|---|---|---|
| **1 Gut call** | The raw changed lines first. The AI's wording stays hidden until you tap act, watch or ignore (skippable) | The AI's view cannot anchor you. Later the app tells you whether the evidence changed your mind |
| **2 Explanations** | In a random order that stays the same per card. None is pre-selected. *Act* and *Watch* stay locked until you pick one or write your own | The first item in a list anchors people, and a default turns a suggestion into a decision |
| **3 Confidence** | 50 to 95 percent. Recorded now and scored later with a Brier score | Calibration only works if the number is yours |
| **4 Devil's advocate** | At 80 percent or more: the two strongest other explanations, what you would see if one were true, and your own track record at that confidence. Rules, no AI. You can keep the number, lower it or go back. One optional line asks for a pre-mortem: if acting on this turned out wrong, what most likely happened? | The machine argues the other side. It never changes your number |
| **5 Decide** | Act, watch or ignore. Logged with what you chose, how sure you were, and why | Nothing happens on its own |
| **Afterwards** | When a tripwire fires, your call is settled for you: held up, or a different explanation was backed. Calibration, **You vs the AI** and **How you used the AI** appear | Evidence, not memory, makes the score honest |

The research behind each choice is in [`docs/HUMAN_JUDGMENT.md`](docs/HUMAN_JUDGMENT.md).

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screens/live-4-gut-call.png" alt="A real rival change on the Brief: the raw changed lines, then Your gut first, what would you do, with Act on it, Keep watching and Ignore, and the AI's read hidden" width="100%"><br><sub><b>1.</b> Your gut first, on a real change. The AI's read stays hidden.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/live-5-explanations.png" alt="Which explanation do you believe? Three hypotheses in random order, none selected, a place to write your own, and Act on it and Keep watching locked until you pick one" width="100%"><br><sub><b>2.</b> Shuffled explanations, none selected. <i>Act</i> and <i>Watch</i> stay locked until you pick.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/live-7-devils-advocate.png" alt="You are 85 percent sure. What would make you wrong? The two strongest competing explanations, what you would see if one were true, and Keep 85, Lower to 70 or Go back" width="100%"><br><sub><b>4.</b> At 85 percent, the other side is argued first.</sub></td>
</tr>
</table>

And afterwards, in the demo workspace (eight simulated weeks, so there are settled calls to score):

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screens/demo-tripwires.png" alt="Tripwires fired: each settled call says whether it held up or a different explanation was backed, with the date and the change that fired it" width="100%"><br><sub><b>Tripwires settle your calls</b> with evidence and a date.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/demo-how-you-used-the-ai.png" alt="You versus the AI, How you used the AI, and What the AI cost: your settled picks against always taking the AI's first explanation, your confidence habits, and the tokens and energy behind the cards" width="100%"><br><sub><b>You vs the AI</b>, <b>How you used the AI</b> and <b>What the AI cost</b>.</sub></td>
<td width="33%" valign="top"><img src="docs/screens/demo-decision-log.png" alt="The Decision log: everything the filters dropped, each with a reason and a Put back button, and your recent decisions" width="100%"><br><sub><b>The Decision log</b>: every drop, with <i>Put back</i>.</sub></td>
</tr>
</table>

### The model gateway

One door for every AI call. Each provider and model is a **lane** with its own per-minute, per-day and per-token limits. The gateway learns the real limits from the providers' own `429` replies and rests a lane instead of retrying into it.

![The model gateway: a request passes validation, caches, budgets and the lane pool; the lanes on the live site are Groq's gpt-oss-120b, qwen3.8-27b and gpt-oss-20b; failures rest a lane for 10 minutes to 12 hours; the reply is an answer or a rules-only reply](docs/images/model-gateway.png)

| Provider (free plan) | Lanes | Soft limit per lane | Calls a day, roughly | On the live site |
|---|---|---|---|---|
| **Groq** | gpt-oss-120b, gpt-oss-20b, qwen3.8-27b | 10 a minute, 95 a day, 7.2K tokens a minute | 285 | **Used** |
| OpenRouter `:free` | gpt-oss-120b, Llama 3.3 70B, Gemma | 15 a minute, 45 a day for the whole account | 45 | In code, off |
| GitHub Models | gpt-4.1-mini | 10 a minute, 40 a day | 40 | In code, off |
| Gemini (optional) | Gemma 4, Flash-Lite and Flash models | 4 to 25 a minute | Up to 12,000 on Gemma 4; 18 to 400 on the others | In code, off (a public deployment should leave it off) |
| Ollama (your machine) | Open-weight models you pull | None | Unlimited | If `OLLAMA_BASE_URL` is set |

Each lane is set at or just below the published limit, so it stops itself before the provider has to. Budgets protect the shared keys: 60 calls a day per visitor and 800 for everyone by default (`AI_DAILY_CALLS_PER_IP`, `AI_DAILY_CALLS_GLOBAL`); a visitor's own key (Settings) bypasses them. Live status, with no secrets: [`/api/llm/status`](https://vigie-nu-six.vercel.app/api/llm/status).

### It never goes dark

![The fallback staircase in six rungs: your browser's memory, the server's memory, free cloud models, a short wait, Chrome's built-in AI, and plain rules. Proved by 46 chaos tests of the gateway, a simulated 13-hour day with no fallback, and the storm drill](docs/images/never-goes-dark.png)

| Rung | What answers | Costs |
|---|---|---|
| 1 | Your browser's memory: the same question asked before | Nothing |
| 2 | The server's memory: recorded demo answers, a cache, and one shared answer for identical requests | Nothing |
| 3 | Free cloud models: the best ready lane first | Free plan quota |
| 4 | A short wait: if every lane is only *paced*, wait up to 20 seconds, twice, instead of stepping down | Seconds |
| 5 | Chrome's built-in AI (Gemini Nano, Chrome 148+ on a capable desktop): same prompts, same checks, nothing leaves your device. It steps in when the cloud lanes are busy, or first if you choose (Settings, *On-device AI*). Vigie never starts the model download itself | Nothing |
| 6 | Plain rules: a standard library of explanations, and the card says so | Nothing |

### The first look

![The first look in eight steps: you paste your website; Vigie reads the homepage; a profile is guessed; you check every field; rivals are suggested; each rival is checked; their pages are found; a first scan opens your brief](docs/images/first-look.png)

Measured on real sites: a scan of five real pages took about 20 seconds with no AI keys and produced one verified price-change card; a real card on day one on 8 of 10 changelogs tried; 246 live event listings from four sources in one request (`docs/TIME_SAVED.md`, `docs/RELIABILITY.md`).

---

## What we built, part by part

Twelve parts: what each does, what it is made of, where it lives and which tests guard it. Line counts are TypeScript, TSX and CSS in exactly the files named; the repository has about 12,000 lines of application code and 3,300 lines of tests.

![Twelve tiles, one per part, each with what it does, what it is made with, where it lives and how many lines it has, over a strip of quality gates](docs/images/parts-map.png)

| # | Part | What it does | Made with |
|---|---|---|---|
| 1 | **First look** | Website in; profile, rivals and a first brief out | React, cheerio, three API routes |
| 2 | **Page reader and diff engine** | Safe, polite fetching; diffs of lines, prices and job posts; rule pre-score | robots-parser, cheerio, ipaddr.js, diff |
| 3 | **Scan pipeline and quote check** | Rules, triage, deep analysis, competing explanations, word-for-word quote check | Zod, eight typed prompts |
| 4 | **Model gateway** | Validation, caches, budgets, a lane pool that learns each limit, single flight, retries | Zod, optional Upstash KV |
| 5 | **On-device lane** | Chrome's built-in Gemini Nano as a no-key fallback | Chrome Prompt API |
| 6 | **Human checkpoint** | Gut call, shuffled explanations, confidence, devil's advocate, tripwires | React; rules only for the challenge |
| 7 | **Track record** | Decision log, calibration (Brier), You vs the AI, How you used the AI | Dexie |
| 8 | **Events lens** | Four listings merged and ranked by fit, distance and your hours; `.ics` export | Four connectors, GeoNames data, ics |
| 9 | **Customers lens** | Hacker News hiring posts become accounts, scored on your rubric, with quoted evidence | HN Algolia API, hand-written scoring |
| 10 | **Local data and honesty cards** | Seventeen tables in your browser. Time saved, AI cost and energy from real counts | Dexie, an EcoLogits-style estimate |
| 11 | **Proof drill and demo** | Eight simulated weeks with recorded answers (0 live calls); a storm drill in your browser | Recorded model answers, fake-indexeddb in tests |
| 12 | **Story page, 3D hero, film** | The welcome story, a three.js ocean, and the film route used for the demo video | three.js, React Three Fiber, hand-drawn SVG |

**Where each part lives, and which tests guard it**

| # | Part | Where it lives | Guarded by tests | Lines |
|---|---|---|---|---|
| 1 | First look | `app/start`, `lib/start`, `components/start`, `app/api/site`, `discover`, `check-sites` | `start`, `first-scan`, `site-known`, `rival-suggest` | 718 |
| 2 | Page reader and diff engine | `lib/engine/*`, `app/api/fetch`, `app/api/jobs` | `fetch`, `engine`, `prices-jobs`, `learn`, `safety` | 775 |
| 3 | Scan pipeline and quote check | `lib/rivals/pipeline.ts`, `lib/engine/verify.ts`, `lib/run/scan.ts`, `lib/llm/prompts/*` | `pipeline`, `verify-quotes`, `evidence`, `sample-card`, `thinking` | 804 |
| 4 | Model gateway | `lib/llm/*`, `app/api/llm` | `gateway`, `gateway-chaos` (46), `limits`, `api-helpers` | 1,349 |
| 5 | On-device lane | `lib/llm/ondevice.ts`, `useOnDevice.ts` | `ondevice` | 158 |
| 6 | Human checkpoint | `components/rivals/ChangeCard.tsx`, `lib/rivals/decide.ts`, `challenge.ts`, `order.ts`, `tripwires.ts` | `challenge`, `decide-meta`, `rivals` | 524 |
| 7 | Track record | `lib/rivals/calibration.ts`, `scoreboard.ts`, `resolve.ts`, `app/log` | `scoreboard`, `demo-calibration` | 118 |
| 8 | Events lens | `lib/opportunities/*`, `app/opportunities`, `app/api/opportunities`, `app/api/geo` | `opportunities`, `connectors`, `geo`, `nearby`, `listings-speed` | 828 |
| 9 | Customers lens | `lib/customers/*`, `app/customers`, `app/api/customers` | `customers` | 328 |
| 10 | Local data and honesty cards | `lib/db.ts`, `store.ts`, `frugality.ts`, `footprint.ts`, `activeTime.ts`, `components/brief` | `frugality`, `footprint`, `active-time`, `time`, `brief` | 829 |
| 11 | Proof drill and demo | `lib/proof`, `app/proof`, `app/demo`, `app/replay`, `lib/demo.ts`, `data/demo` | `proof`, `demo-story`, `demo-baked-real`, `demo-bake-stability`, `judge-path` | 298 |
| 12 | Story page, 3D hero, film | `app/page.tsx`, `app/welcome`, `app/film`, `components/landing`, `components/three`, `components/film` | `pitch` | 4,457 |

<details>
<summary><b>The API surface</b> (thirteen routes, all stateless)</summary>

| Route | Method | What it does | Guard |
|---|---|---|---|
| `/api/site` | POST | Reads one public homepage for the profile guess; returns it and keeps nothing | SSRF guard |
| `/api/discover` | POST | Finds a company's pricing, changelog, blog and careers pages | SSRF guard |
| `/api/check-sites` | POST | Checks each suggested rival site: it must answer, not be parked, not redirect to another company, and name the company in its own title | SSRF guard |
| `/api/fetch` | POST | Fetches a public page for a scan | SSRF guard, robots.txt, per-host rate limits, ports 80 and 443 only |
| `/api/jobs` | GET | Reads public job boards (Greenhouse, Lever, Ashby) | Public data |
| `/api/opportunities` | GET | Merges the four event sources and caches the result at the CDN | Public data, 60 s budget |
| `/api/customers/hn` | GET | The monthly Hacker News hiring thread, reduced to companies | Emails, phones and handles stripped |
| `/api/geo/cities`, `/api/geo/here`, `/api/geo/resolve` | GET | City data (GeoNames), an approximate city from the request, a typed city resolved | Nothing stored |
| `/api/llm` | POST | The gateway. Validates each task, then caches, budgets and lanes | Zod in and out, per-visitor and global budgets |
| `/api/llm/status` | GET | Capacity at a glance | Leaks no key |
| `/api/health` | GET | Which providers have keys, as booleans only | Booleans only |

</details>

---

## Built with

| Layer | Choice | Why |
|---|---|---|
| **App** | Next.js 16 (App Router), React 19, TypeScript strict | One codebase for pages and thin API routes; types catch mistakes at build time |
| **Styling** | Tailwind CSS 4, hand-written components (no UI kit) | Small bundles, full control of the checkpoint's wording and states |
| **Validation** | Zod 4 on every model task, in and out | A model answer that does not fit the schema gets one repair attempt, then the next lane |
| **Local data** | Dexie 4 on IndexedDB (17 tables), dexie-react-hooks | Your data never needs a server |
| **Reading pages** | cheerio, robots-parser, ipaddr.js, diff | Polite, safe, deterministic |
| **Ranking and memory** | Hand-written scoring for events and customers; minisearch finds similar past decisions to give the triage prompt context | Explainable ranks, and no model is involved in ranking events |
| **3D** | three.js with React Three Fiber | The ocean on the story page |
| **Calendar** | ics | Events you mark *Go* export to your calendar |
| **Models at runtime** | Groq free plan (gpt-oss-120b, gpt-oss-20b, qwen3.8-27b); optional OpenRouter `:free`, GitHub Models, Gemini, Ollama; Chrome's built-in Gemini Nano | Free and open-weight only; see [AI in the product](#ai-in-the-product) |
| **Tests** | Vitest 4, fake-indexeddb | 416 tests, no network, no keys |
| **CI and hosting** | GitHub Actions (Node 22), Vercel Hobby, a Docker image | Free end to end |

---

## AI in the product

**Free tiers and open-weight models only. No paid model, credit or plan is used at runtime.** Claude Code was used to *build* the project (declared in [Credits](#credits-and-licence)); nothing at runtime depends on it.

| Task | Tier | What the AI does | What it never does |
|---|---|---|---|
| `triage` | Cheap | Labels a batch of diffs surface or ignore, with a reason | Hide an item without logging it. If the model skips one, it is shown |
| `analyze` | Deep | Summarises a change, proposes competing explanations and their tripwires | Invent evidence. Its quotes are string-matched against the page |
| `rivalSuggest` | Deep | Names up to six likely rivals as bare domains | Reach you unchecked: each site must answer and name that company, and you change any before the scan |
| `siteKnown` | Deep | Only when your homepage turns readers away: fills your profile from what it knows, labelled as a guess | Get around the block |
| `icpRubric`, `opener` | Cheap | Turns your description of your ideal customer into a scoring checklist; drafts a one-or-two-sentence opening line | Send anything. Drafts are labelled drafts |

Two more tasks, `accountExtract` and `oppExtract`, are defined with prompts and rule fallbacks for optional extraction; the shipped flows do not call them. Page text is wrapped as untrusted data, and lines that read like instructions to an AI are withheld from the model (`lib/llm/prompts/common.ts`).

| Run | AI calls | Tokens |
|---|---|---|
| The whole eight-week demo story, recorded once | 12 (6 triage, 6 analysis) | 17,582 |
| The same story for every reviewer afterwards | **0** | **0** |
| A live weekly scan | Nothing changed: 0. Typical: 1 triage and 1 to 3 analyses | About 0.6K to 7.5K |
| The evaluation, once (development only) | 17 | 37,731 |

What leaves your browser: the changed lines of **public** pages, the rival's name, and three profile fields (startup name, one line, customer text). Nothing else. Rules-only mode and Chrome's built-in model send nothing to any provider. Details: [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md).

---

## Human judgment by design

| Decision | Who decides | How the product helps | Why it stays human |
|---|---|---|---|
| Who are my rivals? | **You** | The AI suggests up to six; each site is checked; you change any | You know who you lose deals to. A model only knows who is famous |
| Is this change worth acting on? | **You** | Verified quotes, archive links, the raw diff | Only you know your strategy and appetite for risk |
| Why did the rival do it? | **You** | Explanations are hypotheses, each with tripwires | A model can propose causes; it cannot know intent |
| Am I leaning on the first idea? | **You** | Shuffled order, none pre-selected | The first item anchors; a default becomes a decision |
| Am I too sure? | **You**, prompted | Devil's advocate at 80 percent or more, with an optional pre-mortem line | The machine argues the other side; it never changes your number |
| Can I trust my own record? | **You** | Judgment receipts in the Decision log: each decision carries the hash of the one before it; check the chain, download it, or check a file, all in the browser | It shows casual edits; it is not tamper-proof |
| What exactly did the AI do on this card? | **You**, on demand | "How this card was made" on every new card: the plain-code signals, which model triaged and analysed it, tokens and time, and how many quotes were found word for word | You see the work before you trust the result |
| Did my call hold up? | **Evidence** | Tripwires settle calls with a date | Settling by evidence is what makes the score honest |
| Am I leaning on the AI too much? | **You**, shown your own pattern | *How you used the AI*: how often you took the first explanation, kept or lowered your confidence | People rarely notice their own over-reliance |
| Is this event worth my hours? | **You** | An hour budget warns before a "Go" overruns it | Time is yours to spend |
| Is this company my customer? | **You** | Verbatim snippets; proposes rubric changes you can decline | The rubric is yours |
| Was a filter wrong? | **You** | The Decision log lists every drop with a *Put back* button | A silent filter is a hidden decision |

**Not automated, by design:** sending messages, posting, submitting applications, spending money, and ranking people.

---

## Measured, not claimed

### The evaluation

`npm run eval` sends 25 hand-labelled changes to a fictional rival (13 a founder should see, 12 pieces of noise including one line that tries to give orders to AI tools) through the same code as the app. All 25 cases are in [`docs/EVALS.md`](docs/EVALS.md).

| | Rules only (no AI) | One big prompt | **Vigie** (rules and free models) |
|---|---|---|---|
| Important changes shown | 7 of 13 | 13 of 13 | **13 of 13** |
| Noise kept away | 10 of 12 | 9 of 12 | **10 of 12** |
| Shown cards with a quote found on the page | 8 of 9 | 14 of 16 | **15 of 15** |
| Key fact (the new price) quoted and verified | 4 of 6 | 11 of 12 | **12 of 12** |
| Competing explanations to judge | From a rule library | None: it rates importance | The model's own, on every card |
| Planted prompt injection obeyed | No (but shown) | No | **No** (and not shown) |
| Tokens, energy estimate | 0 | 20,866, 1.5 Wh | 37,731, 3.8 Wh |
| Valid JSON on the first try | n/a | 29 of 29 | 15 of 17 (2 repaired, 0 fell back to rules) |

"One big prompt" is the obvious agent: the same deep model reads the whole old and new page with a careful prompt, and nothing checks its quotes. On these short pages it catches as much for fewer tokens. **On real pages it often cannot start:**

| Real pricing page | One big prompt on Groq's free plan | Vigie |
|---|---|---|
| FreshBooks | **Refused**: 8,987 tokens requested, limit 8,000 a minute | 2,488 tokens; new price quoted and verified; 3 explanations |
| Xero | Answered: 6,527 tokens | 2,528 tokens; new price quoted and verified |
| QuickBooks | Answered: 4,335 tokens | 2,148 tokens; new price quoted and verified |

By our estimate 4 of 16 public pricing pages would be refused outright by one big prompt, and the median page takes 6,424 tokens (`docs/EVALS.md`, *On real pricing pages*). Running it also found real bugs, for example correct quotes like `$24 / month` rejected as too short; each is fixed with a test.

### Reliability

| Evidence | Result |
|---|---|
| Automated tests | **416 passing in 46 files**, no network, no keys |
| Gateway failure injection | 46 chaos tests: 429s, outages, empty and truncated replies, spent budgets |
| A simulated 13-hour day | 1,500 requests: no fallback, no provider-limit violation |
| Black-box smoke test | **23 of 23** checks pass against the live deployment (pages, 404, headers, health, SSRF refusals, malformed input) |
| CI without any AI key | Builds, boots and degrades to plain rules, on purpose |
| Storm drill | [`/proof`](https://vigie-nu-six.vercel.app/proof) lets you try to break it in your own browser |

The honest limits of that evidence, including that only Groq has been exercised with a live key, are in [`docs/RELIABILITY.md`](docs/RELIABILITY.md).

<p align="center"><img src="docs/screens/demo-storm-drill.png" alt="The storm drill page: make up a quote, pull the plug on the AI, hide an instruction in a rival's page. Each drill runs the app's own code in your browser" width="70%"><br><sub>The storm drill at <code>/proof</code>: try to fool it. Every drill runs the app's own code in your browser, with no AI call.</sub></p>

### Time saved

| Weekly task | Before (our estimate) | With Vigie |
|---|---|---|
| Re-open 12 rival pages and compare | 36 to 60 min, plus about 10 min to decide | About a minute of machine time, then 1 to 3 cards at 2 to 3 min each: **5 to 10 min** |
| Scan four event sites | About 40 min | One ranked page: **about 5 min** |
| Skim the Hacker News hiring thread | About 60 min | The top matches, quoted: **5 to 10 min** |
| **Total** | **About 2.5 to 3 h** | **About 15 to 25 min** |

> **Honest status.** The "before" column is an estimate with its assumptions written out, not a timed study. The *Time saved this week* card on the Brief measures your active time in Vigie against your own estimate of the manual pass. A stopwatch protocol is at the end of [`docs/TIME_SAVED.md`](docs/TIME_SAVED.md) so anyone can replace our numbers with theirs.

### Frugality

The funnel keeps AI small: a hash check before any diff, rules before any model, one cheap triage call per scan, a deep model only for what passes, cached answers, and an on-device option. The *What the AI cost* card on the Brief shows tokens, electricity and CO2e of the calls behind your cards, using an open EcoLogits-style estimate. Recording the whole demo story took about 1.7 Wh once. Method and limits: [`docs/RESPONSIBLE_AI.md`](docs/RESPONSIBLE_AI.md).

---

## Run it yourself

Requires Node 20.12 or newer (22 recommended).

```bash
npm install
cp .env.example .env.local   # optional: add free keys
npm run dev                  # http://localhost:3000
```

With no keys it still works: the demo uses its recorded answers, and live scans fall back to plain rules-only mode.

<details>
<summary><b>Scripts</b></summary>

| Command | What it does |
|---|---|
| `npm test` | 416 unit, chaos, story and on-device-lane tests (no network, no keys) |
| `npm run eval` | The evaluation above, rules only against the free models (`-- --rules` needs no key, `-- --write` updates `docs/EVALS.md`) |
| `npm run eval:real` | The same comparison on copies of real pricing pages |
| `npm run typecheck`, `npm run lint` | Strict TypeScript and ESLint |
| `NEXT_STANDALONE=0 npm run build` then `npm run smoke` | Production build, then 23 black-box checks (`SMOKE_URL=...` targets a running server, `SMOKE_AI=1` adds one real AI call) |
| `npm run ai:probe` | One tiny request per free model, then a verdict on how much capacity you really have |
| `npm run bake:demo` | Re-record the demo's model answers with your free keys (`-- --force` asks again) |
| `npm run story:trace` | Shows which tripwire fires in which simulated week |
| `npm run check:secrets` | Fails if a key-like string is in the repository |
| `npm run replay:fetch`, `npm run replay:build` | Build the optional 2025 replay from Internet Archive snapshots, politely and resumably |

</details>

<details>
<summary><b>Free keys</b> (set any subset; more keys, more capacity)</summary>

| Variable | Where to get it | Notes |
|---|---|---|
| `GROQ_API_KEY` | console.groq.com/keys | Free, no card; three open-weight models |
| `OPENROUTER_API_KEY` | openrouter.ai/keys | `:free` models only. **Do not buy credits**: paid use breaks the challenge rules |
| `GITHUB_MODELS_TOKEN` | github.com/settings/tokens | Free; `models:read` permission |
| `GEMINI_API_KEY` | aistudio.google.com/apikey | Free tier. Google's free tier may use prompts to improve its products; leave it off a public deployment |
| `OLLAMA_BASE_URL` | Your own machine | Unlimited and private |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | upstash.com (free, no card) | Shares cooldowns and budgets between serverless instances |
| `AI_DAILY_CALLS_PER_IP` (60), `AI_DAILY_CALLS_GLOBAL` (800) | | Public-demo protection |
| `AI_DISABLED_PROVIDERS` | | For example `gemini`: that provider is never contacted |

Use **one key per provider**. Extra accounts of the same provider do not raise its limits and can get an account restricted. Obey `429` and `Retry-After`, never loop on a failure, and do not run load tests against live free tiers. The chaos and load tests use stubbed providers.

</details>

<details>
<summary><b>Hosting</b></summary>

- **Live:** Vercel Hobby (free) at https://vigie-nu-six.vercel.app, one Groq free key, per-visitor and global daily budgets, Gemini off. Upstash is not configured there, so each instance keeps its own budgets and cooldowns.
- **Vercel Hobby (free) works for anyone.** Add the two Upstash variables so budgets and cooldowns are shared between instances; without them each instance keeps its own, which is looser but still safe, because every lane also learns from the provider's replies.
- **One long-running server is the simplest and most accurate**, because cooldowns and per-minute windows live in memory: `docker compose -f docker/docker-compose.yml up --build` (port 3000, health check on `/api/health`) runs anywhere a container runs, including a free Hugging Face Docker Space (`app_port: 3000`). Not tested in the authoring environment.
- State lives in each visitor's browser. There is no database to run.

</details>

<details>
<summary><b>Using free tiers within the rules</b></summary>

- Obey `429` and `Retry-After`; never loop on a failure. The gateway does this for you.
- Do not run load tests against live free tiers. The chaos and load tests use stubbed providers.
- Do not rotate accounts or keys to multiply a quota, and do not put the web text of unknown pages into a prompt without the guard: lines that read like instructions to an AI are withheld from the model (`lib/llm/prompts/common.ts`).
- If a provider warns or restricts an account, stop and read its notice. `AI_DISABLED_PROVIDERS` switches a provider off without a code change. Google's free tier also allows your prompts to be used to improve its products; leave Gemini off a public deployment if that matters to you.

</details>

<details>
<summary><b>Replay 2025</b> (optional: a year of real pricing history)</summary>

A year of real pricing-page history (Cursor, Windsurf/Codeium, GitHub Copilot) replayed week by week, built from Internet Archive snapshots:

```bash
npm run replay:fetch    # polite, resumable download; stops if the Archive returns 429
npm run replay:build    # uses your free LLM keys if present, otherwise rules-only
```

Without the built file, `/replay` points to the demo story instead and is left out of the navigation; the rest of the app is unaffected. If the Archive blocks you (it did us, with a 429 "suspected abusive bot traffic"), wait and run it again later from your own connection. Do not lower the delays in `scripts/wayback.ts` and do not route around the block.

</details>

---

## Quality gates

Every push to `main` runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml), and a push to `main` is also a live deploy.

| Gate | Command | What it proves |
|---|---|---|
| 1 | `npm ci` | The lockfile installs cleanly |
| 2 | `npm run typecheck` | Strict TypeScript compiles |
| 3 | `npm run lint` | ESLint passes |
| 4 | `npm test` | 416 tests pass, with no network and no keys |
| 5 | `npm run check:secrets` | No key-like string is in the repository |
| 6 | `npm run build` | The production build works |
| 7 | Boot the build, then `npm run smoke` | The built app serves 13 pages, the 404, safety headers, health, SSRF refusals and malformed-input refusals, with **no AI key**, proving it degrades to plain rules |
| By hand | `SMOKE_URL=https://vigie-nu-six.vercel.app npm run smoke`, after each deploy | The same 23 checks pass on the live site |

---

## Repository map

```text
app/               pages (start, rivals, opportunities, customers, log, proof) and 13 api/ routes
components/        brief, rivals, opportunities, start, proof, film, landing, three (3D), ui, layout
lib/engine/        fetch (SSRF guard, robots.txt), diff, prices, jobs, prescore, verify, learn
lib/llm/           gateway, lanes, limits, kv, retry, schemas, rules, ondevice, prompts/ (8 tasks)
lib/rivals/        pipeline, hypotheses, decide, challenge, calibration, scoreboard, tripwires
lib/opportunities/ four connectors, ranking, eligibility, geo, .ics
lib/customers/     Hacker News reader, scoring, openers, privacy
data/              demo workspace and recorded answers, evaluation sets, cities, hypotheses
docs/              AI disclosure, evaluation, reliability, human judgment, responsible AI, diagrams
scripts/           eval, smoke, ai-probe, bake-demo-cache, check-secrets, replay builders
tests/             46 files, 416 tests
docker/            Dockerfile and compose file
```

---

## Documentation

| Document | What is in it |
|---|---|
| [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md) | Models, providers, tools, roles and plan; tokens and calls per run; what goes to a provider |
| [`docs/HUMAN_JUDGMENT.md`](docs/HUMAN_JUDGMENT.md) | Where a human decides, and the research behind each choice |
| [`docs/RESPONSIBLE_AI.md`](docs/RESPONSIBLE_AI.md) | Data used, risks and what we did about them, energy, known limits |
| [`docs/TIME_SAVED.md`](docs/TIME_SAVED.md) | The estimate with its assumptions, what is measured, a stopwatch protocol |
| [`docs/EVALS.md`](docs/EVALS.md) | The 25-case evaluation against one big prompt, and on real pricing pages |
| [`docs/RELIABILITY.md`](docs/RELIABILITY.md) | Free-tier capacity, failure handling, tests, and the honest limits of the evidence |
| [`docs/SUBMISSION.md`](docs/SUBMISSION.md) | The challenge checklist mapped to evidence |
| [`docs/REUSE.md`](docs/REUSE.md) | Run, host or fork Vigie for free: no key, one key, Docker, Vercel |
| [`docs/architecture.mmd`](docs/architecture.mmd) | The architecture as editable Mermaid text (GitHub draws it) |
| [`docs/images/`](docs/images), [`docs/screens/`](docs/screens) | The diagrams on this page (PNG and editable SVG) and the screenshots: a live run on a real startup, and the demo workspace |
| [`NOTICE.md`](NOTICE.md) | Data sources, licences and attributions |

---

## Responsible AI and known limits

| Risk | What we did |
|---|---|
| Hallucinated evidence | Quotes are string-matched against the page. No match means *Unverified* and a standard library of explanations. Models never produce links |
| Over-trusting explanations | Labelled as hypotheses, each with disconfirming tripwires. A devil's advocate at 80 percent or more. Your calibration is tracked |
| Silent filtering | Triage fails open; every drop is logged and reversible |
| Prompt injection from pages | Page text is untrusted data; instruction-like lines are withheld. The evaluation's planted attack is neither shown nor obeyed |
| Acting on someone's behalf | Vigie never sends, posts or applies. Drafts are labelled drafts |
| Fair use of the web | robots.txt honoured and cached, per-host rate limits, a clear user agent, an SSRF guard, ports 80 and 443 only. Where a site blocks us we stop and wait |
| Fair use of free AI | One key per provider, `429` and `Retry-After` obeyed, daily budgets on shared keys, no load tests against live providers |
| Privacy | Your data stays in your browser. Providers see only public page lines and three profile fields. Third-party personal data in job posts is stripped before storage |

**Known limits, stated plainly**

- Only Groq has been exercised with a live key. The other lanes are covered by stubbed tests and discover their models at run time.
- Pages that need JavaScript to render cannot be read, and are reported as such.
- Small free models make mistakes. Explanations are starting points for your judgment, not findings.
- The time-saved baseline is our estimate, not a timed study. We want stopwatch results from founders outside our team.
- Rules-only mode is deliberately plain. The on-device model is small and its quality is not measured.
- A first scan sees only what a rival dates; a rival with no dated changelog shows no change until the second scan.
- The Customers lens depends on a checklist that a small model writes from your ideal-customer line, so identical input can match different companies: of three live runs on 18 Dec, one matched 5 companies and two matched none. The page then says "None fit yet" and shows the checklist so you can edit it.
- Not legal, financial or investment advice. It reads public pages and reports changes.

**Deviations from the plan.** No shadcn/ui (hand-written Tailwind components); the LLM cache key omits the model, so results are shared across providers; Node 20 is supported; the generic "any events page" extractor is not built; the evaluation is a script (`npm run eval`) and a report (`docs/EVALS.md`), not a page.

The full list is in [`docs/RESPONSIBLE_AI.md`](docs/RESPONSIBLE_AI.md).

---

## Roadmap

Not built yet, in the order we would do them:

1. **A proper study.** Stopwatch results from founders outside our team, to replace our time-saved estimate.
2. **Reminders in your calendar** for events you mark *Go* (today you can export an `.ics` file), and more event sources outside Luma's coverage.
3. **A richer battlecard export** (today you can copy a rival's card as Markdown).
4. **An "ask your lookout" box** over your own decision history, with the same evidence rules.
5. **Keyboard shortcuts** for the checkpoint.

---

## Credits and licence

- **Made by** the Vigie team (the members are listed on the [Devpost page](https://devpost.com/software/vigie-2lz65h)) for the AI Agents for Founders Challenge, HETIC 2026.
- **Built with AI assistance, at build time only.** The code, tests and documentation were written with Claude Code (Anthropic's Claude models) working from a human-approved plan; a human directed the work, ran the checks and reviewed every claim. Nothing at runtime depends on it. See [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md).
- **The demo video's voice** is synthetic: Kokoro (open weights, Apache-2.0), run locally. No real person's voice is used or imitated. The music is synthesised in code.
- **Data sources** are public (Devpost, Devfolio, Unstop, Luma, Hacker News through Algolia, public careers boards, the Internet Archive) and fetched politely. City data is derived from GeoNames (CC BY 4.0). Vigie is not affiliated with any of them. See [`NOTICE.md`](NOTICE.md).
- **Licence:** [MIT](LICENSE).
