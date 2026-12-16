# Responsible AI

## Data used
- **Public web pages** of companies the founder names (pricing, changelog, blog, careers), public job boards, public event listings, and the public monthly Hacker News hiring thread. Only company-level data is kept.
- **The founder's own profile**, typed by them, stored in their browser (IndexedDB). Three fields (startup name, one-liner, ideal-customer text) are sent to a model provider with each analysis; nothing else about them is.
- **The demo workspace is fictional**: two invented companies on reserved `.example` domains, simulated pages, a made-up founder. No real person or company is in it.
- No third-party personal data: emails, phone numbers, @handles and named contacts are stripped from job posts before storage, and the authors of posts are never read.

## Risks and what we did about them

- **Hallucinated evidence.** Quotes are string-matched against the page text; failures are shown as "not found on page". If no quote verifies, the model's explanations are discarded in favour of a standard library and the card is badged "Unverified". Models never produce URLs.
- **Over-trusting explanations.** The interface says "hypotheses, not facts"; each hypothesis carries disconfirming tripwires; at high confidence the card makes the founder argue the other side; the founder's own calibration is tracked.
- **Silent filtering.** Triage fails *open* (anything the model skips is shown), and every drop is logged and reversible.
- **Prompt injection from web pages.** Page text is wrapped as untrusted data, wrapper tags are stripped, and lines that read like instructions to an AI are withheld from the model. A page can still be wrong or misleading; the founder sees the original text and diff, not only the model's reading.
- **Acting on someone's behalf.** Vigie never sends, posts or applies. Drafts are labelled drafts.
- **Fair use of the web.** `robots.txt` is honoured and cached; per-host rate limits and a clear user agent apply; private and internal addresses are blocked (SSRF guard); only ports 80 and 443 are used. Where a site blocks us (the Internet Archive's abuse filter did), we stop and wait rather than work around it.
- **Fair use of free AI tiers.** One key per provider, `429` and `Retry-After` obeyed, no quota multiplication, no load tests against live providers, per-visitor and global daily budgets on shared keys. Free tiers have small limits and we design around them rather than around the rules.
- **Provider privacy.** Free model providers may log prompts, and Google's free Gemini tier may use them to improve its products, so Gemini is off by default on a public deployment. Don't put secrets in your profile. Rules-only mode sends nothing to any model. Visitors' own keys stay in their browser.
- **Security.** No secrets in the repository (`npm run check:secrets`), keys only through environment variables or the visitor's own browser storage, strict input validation on `/api/llm`, no open prompt proxy, security headers on every response.
- **Equal access.** Everything runs on free tiers or open-weight models. A reviewer or a founder with no budget gets the same product; a founder with a local Ollama model gets an unlimited private lane.

## Known limits and failure cases
- **Pages that need JavaScript rendering cannot be read** and are reported as such, not guessed at.
- **Small free models make mistakes.** In our own recording, free models proposed some generic tripwires (for example a watch for the word "feature") that rarely fire, and two models initially quoted evidence in a way our checker wrongly rejected (fixed, with tests). Explanations are starting points for the founder's judgment, not findings.
- **Filters can be wrong.** A rule or model can drop something that mattered. That is why every drop is listed with its reason and can be put back, and why overturned drops feed back into the filter.
- **Event and jobs data can be stale** or incomplete; listing sites change.
- **Rules-only mode is deliberately plain**: a standard library of explanations, badged as such.
- **Bias.** The ranking favours well-known events and companies with public job posts; early-stage rivals with few public pages are under-observed. Events are ranked for the founder's stated location and hour budget, which can hide good events elsewhere.
- **Calibration needs data.** The score needs at least three settled calls and is noisy below about ten.
- **Not legal, financial or investment advice.** It reads public pages and reports changes.
