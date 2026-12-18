# Time-Saved Report

> **Honest status.** The numbers in the "measured" section come from running this repository. The **manual baseline is an estimate** with its assumptions written out, not a study. A stopwatch protocol is at the bottom so anyone can replace it with their own numbers.

## The task, before and after

A founder who tracks 3 rivals (pricing, changelog, blog and careers pages = 12 pages), looks for events worth attending, and looks for customers.

| Weekly task | Before (estimate, with assumptions) | With Vigie |
|---|---|---|
| Re-open each rival page and compare with last week | 12 pages × 3–5 min to open, read and compare with notes = **36–60 min**, plus ~10 min to write down what changed and decide | One click. About one minute of machine time. You read only the changes that passed the filters (usually 1–3 cards, 2–3 min each including your decision) = **~5–10 min** |
| Scan Devpost, Devfolio, Unstop and Luma for events; check dates, distance, eligibility | **~40 min** | One ranked page with distance, hours and a budget check = **~5 min** |
| Skim the monthly Hacker News hiring thread (hundreds of posts) for companies that fit | **~60 min** | Top matches with the matching sentence quoted = **~5–10 min** |
| **Total** | **≈ 2.5–3 h** | **≈ 15–25 min** |
| **Estimated saving** | | **≈ 2.2–2.7 h a week, about 85–90%** |

Assumptions: the founder already knows which rivals and pages matter; reading speed and note-taking are average; the manual pass is done properly rather than skimmed. A founder who skims will save less in time and miss more. The saving is only real if the filter is not hiding things you wanted, which is why the Decision log counts what you put back.

## Measured in this repository (2026-12-16)
- **The engine.** Eight simulated weeks of two rivals, 32 page reads, diffing, filtering, tripwire checks and decisions' bookkeeping run in **about 0.7 s offline**; the model answers are recorded. With live models, a tiny request took 0.2–0.6 s in the capacity probe (full analyses were not timed).
- **Opportunities.** `/api/opportunities` merged **246 live listings** from four sources in one request and ranked them for a Bengaluru founder; 2 passed the "needs you" bar (0.6 or more) on the first load.
- **Customers.** The Hacker News hiring thread reduced to company-level accounts; the top five were shown for review.
- **Live rival scan.** A scan of 5 real pages finished in about 20 seconds with no AI keys (rules only) and produced one verified price-change card from a real page.
- **Spend.** The recorded demo story cost 12 AI calls and about 17.6K tokens once, and nothing afterwards (see `docs/AI_DISCLOSURE.md`). The card "What the AI cost" on the Brief compares a workspace's usage with sending every page whole to a large model.

## What reading the pages alone would take (computed, 18 Dec 2026)

This is **not a stopwatch run**; it is arithmetic on real pages we already measured. On 16 Dec 2026 `npm run pages:measure` fetched 16 real public pricing pages (`data/evals/page-sizes.json`). The median page is 13,417 characters of text. At about 5.7 characters per English word (our conversion) that is roughly **2,350 words** a page.

| Pages read | Words | Pure reading time at 238 words a minute (a commonly cited average for silent reading of non-fiction) |
|---|---|---|
| 1 page | ~2,350 | about 10 min |
| 12 pages (3 rivals, 4 pages each) | ~28,000 | about **2 h** |
| 15 pages (5 rivals, 3 pages each) | ~35,000 | about **2.5 h** |

What it shows: reading every word of 12 to 15 such pages takes about as long as our whole 2.5 to 3 hour manual estimate, before any comparing or note-taking. A founder who really does the pass in 36 to 60 minutes is therefore skimming, and would miss changes. What it does not show: how long Vigie takes a human end to end, how long a particular founder takes, or that every page is as long as a pricing page (changelogs and careers pages may be shorter). The honest claim stays "estimate, with a computed reading-time lower bound for a full read". Vigie's own side is measured: a first scan took 17, 24 and 76 seconds on real sites on 18 Dec, an unchanged page costs nothing, and the in-app card measures the founder's active time.

## Measured in the app, for every founder
The Brief now measures Vigie's side of the comparison instead of estimating it. It counts **active time in Vigie**: the tab is visible and there was a click, key press or scroll in the last 90 seconds, and gaps over 15 seconds (a sleeping laptop, a throttled background tab) are not counted. It adds this up per ISO week, in this browser only, and nothing is sent anywhere (`lib/activeTime.ts`, tested in `tests/active-time.test.ts`).

It compares that with the **founder's own estimate** of the manual weekly pass, asked during onboarding and editable in Settings (150 minutes by default, the low end of the table above). In the demo the card shows the time spent per simulated week; in a real workspace it shows the time saved this week. The stopwatch test below remains the stronger evidence, because the manual side is still an estimate.

## How to measure it yourself (10 minutes)
1. Time yourself doing one manual weekly pass for 3 rivals with a stopwatch: open each page, find what changed, write it down.
2. Time one Vigie pass **including your decisions** on every card (the *Time saved this week* card on the Brief gives you this number too).
3. Report both, and the number of items you *disagreed with* in the Decision log.
4. Ideally have someone who did not build it do step 2 cold, with no help, and write down where they got stuck.

| | Manual | Vigie | Notes |
|---|---|---|---|
| Measured by: ______ on ______ | ___ min | ___ min | items put back: ___ |
