# Submission guide (AI Agents for Founders Challenge, HETIC 2026)

**Deadline: 18 Dec 2026, 17:00 Paris time = 21:30 India time.** Devpost's own header may show a different hour; treat the rules page as binding and submit by about 19:30 IST.

## 1. What Devpost requires, and where it is

| Required | Where |
|---|---|
| Project page in English | Write it from section 6 below |
| Demo video, 3 min maximum, YouTube or Vimeo, a complete run **including the human checkpoint** | Script in section 5 |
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
- [ ] `npm test && npm run typecheck && npm run lint` pass; `NEXT_STANDALONE=0 npm run build && npm run smoke` pass.
- [ ] Create the **public** GitHub repo yourself (name it, choose MIT), `npm run check:secrets`, check `git status` shows no `.env*`, then push.
- [ ] Replace `Mohit242-bit/Vigie` and `<add the deployed URL here>` in `README.md`, and the user agent in `.env.example`.
- [ ] Deploy; open it in a clean browser window; click *Open the demo*; follow the path on the Brief; run `npm run smoke` against the hosted URL.
- [ ] Optional: `replay:fetch` and `replay:build` from your own connection **only if** the Internet Archive accepts it later. Never route around its block. Without it `/replay` points to the demo story.
- [ ] Stopwatch test (10 minutes, ideally your teammate cold) and add the numbers to `docs/TIME_SAVED.md`.
- [ ] Record the video (section 5), upload to YouTube or Vimeo (unlisted is fine), test the link while logged out.
- [ ] Fill the Devpost page (section 6), paste the repo and demo links, add the architecture image, submit **by 19:30 IST on 18 Dec**.
- [ ] Afterwards: keep the app up until winners are announced (week of 11 Jan 2027); judges may ask for a live demo, so keep the hosted link and your Groq key working.

## 5. Video script (about 2:50)
| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | The Brief with the demo open | A founder has no time to watch rivals. Vigie does the reading; the founder keeps the decisions |
| 0:15–0:50 | Rivals → Run weekly scan (scans 1–3), a price-rise card with verified quotes | It drops noise (show one dropped item), keeps what matters, and every quote is checked against the page |
| 0:50–1:30 | **The human checkpoint**: pick an explanation, set 85%, the devil's-advocate panel appears, lower it or keep it | The machine argues the other side; the founder decides and the number is theirs |
| 1:30–2:05 | Scans 4–8: a tripwire fires, the green panel says the call held up (or did not), the calibration meter appears | Evidence settles the call, so the score is honest |
| 2:05–2:25 | Decision log → Put back; Opportunities hour-budget warning | Nothing is hidden for good; "Go" warns before it costs hours |
| 2:25–2:50 | Settings → AI capacity; the "What the AI cost" card; mention the rules-only fallback | Free tiers only, one pool of models, and when they run out it degrades, it doesn't break. About 17K tokens for the whole story, recorded once |

## 6. Devpost project page outline
Tagline; **Problem**; **What it does** (three lenses, human checkpoint first); **How it works** (funnel: rules → cheap model → deep model → verified quotes → tripwires → decision → calibration; architecture image); **Equal access** (free tiers only; the pool, the cache, the fallback; tokens per run); **Human judgment**; **Responsible AI and limits** (be candid: only Groq verified live, rules-only is plain, Archive block); **Time saved** (estimate with assumptions, plus your measured numbers); **What we learned** (two real bugs found by running against real models, see `docs/RELIABILITY.md`); **Built with** (Next.js, TypeScript, Dexie, Zod, Groq open-weight models, vitest); links.

## 7. Criteria → evidence
| Criterion (weight) | Evidence |
|---|---|
| Business value and time saved (25) | `docs/TIME_SAVED.md`, the hour-budget warning, the frugality card |
| Human judgment by design (20) | `docs/HUMAN_JUDGMENT.md`; confidence, devil's advocate, tripwires, calibration, Decision log |
| Agent design and reliability (20) | `docs/RELIABILITY.md`, 302 tests, chaos and load tests, smoke test, rules-only fallback |
| Frugality and accessibility (15) | Free tiers only, recorded demo (0 quota), "What the AI cost" card, 17.6K tokens for the whole story |
| User experience (10) | The three-minute path on the Brief, the capacity pill, plain-language states |
| Documentation and responsible AI (10) | This folder, with limits stated plainly |

## 8. Team and honesty notes
- The rules set no minimum contribution per member, but the member list is public and **every listed member must be eligible and able to show proof of enrollment**. A teammate who cannot be reached when the organizer asks could delay or void a prize.
- Describe the work accurately. Do not claim your teammate built things they did not.
- Judges may ask for a live demo: whoever presents must be able to run the demo workspace and explain the human checkpoint.
