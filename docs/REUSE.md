# Reuse Vigie

Anyone can run, host or fork Vigie for free. This page is the short path. Nothing here needs a paid model, a paid plan or an account with us.

## Fastest: use the hosted copy

Open https://vigie-nu-six.vercel.app and paste your website. No sign-up. Your data stays in your browser. The hosted copy shares a small free AI allowance with everyone, so on a busy day it falls back to plain rules and says so; the demo workspace costs no allowance at all.

## Run it on your machine in about a minute (no key)

```bash
git clone https://github.com/Mohit242-bit/Vigie.git && cd Vigie
npm ci
npm run dev        # http://localhost:3000
```

With no key the app runs in rules-only mode: the demo, the storm drill (`/proof`) and every plain-code step work. To turn on AI, copy `.env.example` to `.env.local` and add one free key (never commit it):

| Key | Where to get it | Notes |
|---|---|---|
| `GROQ_API_KEY` | console.groq.com, free plan | The lane we run live. Three open-weight models |
| `OPENROUTER_API_KEY` | openrouter.ai, `:free` models | Optional second provider |
| `GITHUB_MODELS_TOKEN` | a GitHub token with `models:read` | Optional third provider |
| `OLLAMA_BASE_URL` | your own Ollama server | Fully private, unlimited, runs on your hardware |

Keep the Gemini free tier off if people in the EEA, Switzerland or the UK will use your copy: Google's terms bar free-tier API use for them.

## Host your own copy

- **Vercel:** [Deploy with Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FMohit242-bit%2FVigie&env=GROQ_API_KEY&envDescription=A%20free%20Groq%20key%20turns%20on%20live%20AI.%20Leave%20it%20empty%20for%20rules-only%20mode.&envLink=https%3A%2F%2Fconsole.groq.com%2Fkeys). Add the key in the project settings, not in the repository.
- **Docker:** `docker compose -f docker/docker-compose.yml up --build` (keys are read from your shell or an `.env` file next to the compose file).
- **Codespaces or a dev container:** open the repository in a Codespace; `.devcontainer` installs and starts it.
- **Shared limits (optional):** add a free Upstash Redis database (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) so per-visitor budgets and provider cooldowns are shared across server instances. It stores counters and recorded demo answers only, never your data.

## Make it yours

- Track your own rivals: paste your site on `/start`, or add rivals on `/rivals`. Nothing in the code is specific to one market.
- Change the daily limits with `AI_DAILY_CALLS_PER_IP` and `AI_DAILY_CALLS_GLOBAL`; switch a provider off with `AI_DISABLED_PROVIDERS`.
- Add a provider lane in `lib/llm/lanes.ts` (see the comment at its top), with a test and a line in `docs/AI_DISCLOSURE.md`.
- Read `docs/RELIABILITY.md` before changing the gateway: every failure mode has a test.

Licence: MIT.
