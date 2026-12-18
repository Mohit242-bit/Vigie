# Submission guide (AI Agents for Founders Challenge, HETIC 2026)

**Deadline: 18 Dec 2026, 17:00 Paris time = 21:30 India time.** Devpost's countdown shows 19 Dec, 03:30 India time (23:00 Paris), but the organiser's own text on the overview and on the rules page says 17:00 Paris (checked 16 Dec): treat 17:00 as binding and submit by about 19:30 IST. Press **Submit**: a saved draft is not a submission.

## 1. What Devpost requires, and where it is

| Required | Where |
|---|---|
| Project page in English | Write it from section 6 below |
| Demo video, 3 min maximum, YouTube or Vimeo, showing a complete run of the agent **including the human checkpoint** | Section 5: film scenes around real footage of the demo (a cartoon alone is not a run) |
| A way for judges to test at no cost | Hosted URL (`README.md` → Try it), Codespaces button, Docker; the demo workspace needs no key and no AI quota |
| Public code repository with installation instructions | `README.md`; create the repo, run `npm run check:secrets`, then push |
| Architecture diagram | `docs/architecture.mmd` (render it as an image and upload it to the project page) |
| AI Disclosure Statement (every model, provider and tool; role; plan; tokens or calls per run) | `docs/AI_DISCLOSURE.md`: **edit the Status column to match the deployment** |
| Time-Saved Report | `docs/TIME_SAVED.md`: add your own stopwatch numbers |
| Human Judgment section | `docs/HUMAN_JUDGMENT.md` |
| Responsible AI section | `docs/RESPONSIBLE_AI.md` |
| Reliability evidence (supports the "agent reliability" score) | `docs/RELIABILITY.md` |

## 2. Rules that can disqualify a team
- **Paid AI at runtime.** Runtime models must be open-weight or free tiers. No paid credits, plans or subscriptions. Check that your Groq console shows the Free plan, never buy OpenRouter credits, and never put a paid key on the deployment.
- **A false or incomplete AI Disclosure.** It must match what is actually deployed, and it must declare AI used to build the project.
- **Plagiarism**, and **submitting after the deadline**.
- **Eligibility.** Every member must be 18 or over and currently enrolled in higher education (proof is requested before any prize is paid), in a team of **2 to 4**, and in **only one team**.
- **No secrets** in the repository, the video or any export.

## 3. Hosting and the GitHub Student Developer Pack
Only the **runtime models** are restricted. A host, a domain and monitoring are not models, but declare them so nothing looks hidden, and keep the project runnable on a free host so "could anyone reuse it?" stays true.
- **Safest:** Vercel Hobby (free) with Upstash Redis (free), or the Docker image anywhere. Add `GROQ_API_KEY` in the host's environment settings, never in the repository.
- **Pack perks that are rule-safe and useful:** a free `.tech` / `.me` / Name.com domain; an uptime monitor on `/api/health` (Honeybadger, Datadog or New Relic); GitHub Codespaces (the repo has a devcontainer, so reviewers can open it in a browser); Codecov for a coverage badge.
- **Do not use** Azure OpenAI, Azure AI Foundry or any other credit-funded **model** at runtime. If you host on Azure or Heroku credit, write "hosting only, funded by GitHub Student Developer Pack credit, hosts no model" in the AI Disclosure.
- AWS and DigitalOcean credits are no longer in the pack (the live offer list on 2026-12-16 has neither).

## 4. Ordered checklist
- [ ] Teammate: registered on Devpost for this challenge, **added in Manage Team**, eligible (student, 18+, not on another team), and agrees to be listed. Agree on how a prize would be split.
- [ ] Groq key on the **Free plan**; `.env.local` locally, the host's environment settings in production. Optional second provider (OpenRouter `:free` key or GitHub Models token) for redundancy. Gemini only after you understand Google's recent notice.
- [ ] `npm run ai:probe` shows your lanes; `npm run bake:demo` has been run (the cache in the repo is already baked from real Groq answers; re-run only after changing a prompt or the story).
- [x] `npm test && npm run typecheck && npm run lint` pass (416 tests in 46 files, 2026-12-18); `NEXT_STANDALONE=0 npm run build` passes; `npm run eval` results are in `docs/EVALS.md`.
- [x] Public repository https://github.com/Mohit242-bit/Vigie (MIT), `npm run check:secrets` passes, no `.env*` tracked, CI green.
- [x] README links, the deployed URL and the user agent in `.env.example` point at the real repository and site.
- [x] Deployed on Vercel Hobby: https://vigie-nu-six.vercel.app (Groq free key, Gemini off, daily budgets set); `npm run smoke` passes against it with one real AI call.
- [ ] Before submitting: open the site once more in a clean (private) window, click *Open the demo*, follow the path on the Brief.
- [ ] Recommended: turn on two-factor authentication on the Vercel and GitHub accounts that own the site and the repository.
- [ ] Optional: in Chrome 148+ on a capable desktop, Settings → *On-device AI* → download the model, choose *First*, run a scan, and note what you see (our laptop reports the model unavailable, so the lane has not answered on real hardware yet).
- [ ] Optional: `replay:fetch` and `replay:build` from your own connection **only if** the Internet Archive accepts it later. Never route around its block. Without it `/replay` points to the demo story.
- [ ] Stopwatch test (10 minutes, ideally your teammate cold) and add the numbers to `docs/TIME_SAVED.md`.
- [ ] Upload the video (section 5) to YouTube or Vimeo (unlisted is fine) and test the link while logged out.
- [ ] Fill the Devpost page (section 6), paste the repo and demo links, add the architecture image, press **Submit** **by 19:30 IST on 18 Dec**.
- [ ] After judging: rotate the Groq key in the Groq console and update it in Vercel's environment settings.
- [ ] Afterwards: keep the app up until winners are announced (week of 11 Jan 2027); judges may ask for a live demo, so keep the hosted link and your Groq key working.

## 5. Video (2:54): a drawn pitch, then a real run
Published: https://youtu.be/SAxTrnu3V3Q (public, 2:54, checked logged out on 18 Dec).

The rules ask for a video of 3 minutes at most that shows **a complete run of the agent, including the human checkpoint**. The video has three parts: the problem and the product, drawn in code; then the real product, live; then the address.

| Time | Picture | What it covers |
|---|---|---|
| 0:00–0:03 | The home page, exactly as a visitor first sees it | Every Monday, a founder should know three things |
| 0:03–1:54 | **The pitch, drawn in SVG code** (`/film/pitch`; any frame: `/film/pitch?t=<seconds>`): the founder's pile of tabs and the price rise that sails past; what AI tools hand you today (a confident verdict, a quote nobody checked); Vigie and its three lenses; the first look (website → profile → AI-suggested rivals, each site opened, a made-up one dropped → *Your market today*); the weekly funnel (plain code, a small free model, a bigger free model, every quote checked); the human checkpoint (shuffled explanations, how sure you are, the other side at 85%, the logged call); tripwires; the evaluation numbers; free models and the fallbacks; data that stays in the browser | The problem, then what Vigie does about each part of it, and which AI does what |
| 1:54–2:50 | **Live run on the hosted site**, recorded by a scripted browser: plane.so → the profile read from its homepage, the city set to Paris → ClickUp, Notion and Asana suggested and each site checked → the scan (waiting sped up; a clock on screen shows real time) → *Your market today* 41 seconds after the start → a ClickUp card: the gut call, the explanations with their quotes found on the page, one picked, 75%, *Keep watching*, logged | The real thing: a complete run, including the human checkpoint |
| 2:50–2:54 | The film's closing card, with the address | Vigie. The lookout spots. You steer. |

The voice-over is synthetic: Kokoro (open weights, Apache-2.0), voice `af_heart`, run locally; no real person's voice is used or imitated. Captions are burned in. The music is synthesised in code (a few sine chords), with no samples. Only waiting is sped up, and the clock always shows real time.

Still frames for the thumbnail or the project page: `/film?t=<seconds>&chrome=0`; the storyboard is `/film?board=1`.

## 6. Devpost project page outline
Tagline; **Problem**; **What it does** (three lenses, human checkpoint first); **How it works** (funnel: rules → cheap model → deep model → verified quotes → tripwires → decision → calibration; architecture image); **Equal access** (free tiers only; the pool, the cache, the fallback; tokens per run); **Human judgment**; **Evaluation** (the table from `docs/EVALS.md`); **Unlimited mode** (Chrome's built-in model, then rules); **Responsible AI and limits** (be candid: only Groq verified live, rules-only is plain, Archive block, the on-device lane not yet run on real hardware); **Time saved** (estimate with assumptions, plus your measured numbers); **What we found** (one big prompt is refused outright on 4 of 16 real pricing pages on a free tier, while Vigie sends 2.1K to 2.5K tokens: `docs/EVALS.md` → *On real pricing pages*); **What we learned** (bugs found by running against real models and real pages, see `docs/RELIABILITY.md`); **Built with** (Next.js, TypeScript, Dexie, Zod, Groq open-weight models, vitest); links.

## 7. Criteria → evidence
| Criterion (weight) | Evidence |
|---|---|
| Business value and time saved (25) | `docs/TIME_SAVED.md`; the *Time saved* card measures active time against the founder's own estimate; the hour-budget warning |
| Human judgment by design (20) | `docs/HUMAN_JUDGMENT.md` (with the research behind each choice); a one-tap gut call before the AI's read, the *You vs. the AI* score settled by tripwires; shuffled explanations with no default, devil's advocate, tripwires, calibration, the *How you used the AI* card, Decision log; the story page (`/welcome`) lets a judge try the checkpoint on a real recorded card in one minute |
| Agent design and reliability (20) | `docs/EVALS.md` (13 of 13 material changes, 15 of 15 cards with a verified quote, injection ignored; against one big prompt, and on real pricing pages); `docs/RELIABILITY.md`; the storm drill (`/proof`), where a judge tries to fool it; 416 tests including chaos and load; smoke test against the live site; cloud → wait → on-device → rules |
| Frugality and accessibility (15) | Free tiers only; recorded demo (0 quota); *What the AI cost* card with tokens, Wh and CO₂e (EcoLogits method); the AFNOR Spec 2314 checklist in `docs/RESPONSIBLE_AI.md`; on-device mode with no quota |
| User experience (10) | The front door: type your website and your rivals', see real cards in about a minute (`/start`); the story page and the film, the three-minute path on the Brief, the capacity pill, plain-language states |
| Documentation and responsible AI (10) | This folder, with limits stated plainly |

## 8. Team and honesty notes
- The rules set no minimum contribution per member, but the member list is public and **every listed member must be eligible and able to show proof of enrollment**. A teammate who cannot be reached when the organizer asks could delay or void a prize.
- Describe the work accurately. Do not claim your teammate built things they did not.
- Judges may ask for a live demo: whoever presents must be able to run the demo workspace and explain the human checkpoint.
