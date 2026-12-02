# ai-travel-agent

[![CI](https://github.com/guidugaich/ai-travel-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/guidugaich/ai-travel-agent/actions/workflows/ci.yml)

An AI travel agent you talk to in chat. It helps turn a loose idea ("Asia this summer", "a hiking trip") into a concrete plan, keeps that plan up to date, and later helps book it. Telegram comes first. Other chat channels, a website and a mobile app follow on the same core.

The product name is deliberately undecided. Everything here says "the agent" or "the app", and the brand will be configuration.

## What makes it different

Chat-based planners are unreliable about time: what time it is now, which timezone you're in, when you need to leave, and what "tomorrow" means at 00:30 halfway around the world. This project is designed around two rules:

1. **The model never owns time.** Deterministic, tested code resolves timezones, does time arithmetic and spots ambiguity. The language model calls that code as tools. If something is ambiguous, the agent asks instead of guessing.
2. **The trip plan is structured data, not prose.** Trips and events live in a database and change only through typed, validated commands. Each command produces a diff that can be previewed, confirmed and undone. Every itinerary shown is rendered from that data.

The same principle covers other facts that change, such as prices, availability and entry rules. They come from tools with sources, never from the model's memory.

## Current state

The core is built (time rules, where you are, your trip's events and when to be at the airport), and so is storage (Postgres, in Docker for local development, plus `pnpm seed` to load a trip). So is the agent loop (tools, preamble, output check, conversation history), tested with a scripted fake model. The Telegram bot runs locally (`pnpm bot`) with a real model: `gpt-oss:20b` through Ollama, or DeepSeek V4.1 Flash on Scaleway (Paris), which the evals (`pnpm eval`) chose for the deployed bot. Next: deploying it.

The app is built in **slices**: small, complete versions you can actually use, each adding one capability. See the [roadmap](docs/roadmap.md).

| Step                                                                                     | Status      |
| ---------------------------------------------------------------------------------------- | ----------- |
| Tooling: monorepo, strict TypeScript, lint, format, boundary rules, tests, git hooks, CI | Done        |
| [Product](docs/product.md) and [roadmap](docs/roadmap.md)                                | Done        |
| Slice 1: answer time questions about a trip ([spec](docs/slices/01-time-questions.md))   | In progress |
| Slice 2: change the plan, with preview, confirm and undo                                 | Planned     |
| Slice 3: turn a loose idea into a draft trip                                             | Planned     |
| Slice 4: personalization                                                                 | Planned     |
| Slice 5: affiliate booking links                                                         | Planned     |

## Repository layout

```
packages/
  core/           business logic: domain, time rules, services, ports; no I/O, depends on nothing
  agent/          LLM loop, tools, prompts; provider-agnostic
  openai-compatible/  LLM adapter for the "chat completions" HTTP format (OpenAI, Ollama, many others)
apps/
  telegram-bot/   Telegram adapter and the program's entry point
  evals/          `pnpm eval`: scores LLMs on the slice's examples
  web/, mobile/   reserved for future clients
```

The structure is hexagonal (ports and adapters): the core holds all business logic and knows nothing about Telegram, HTTP, databases or LLM vendors. Dependencies point inwards (apps → agent → core), and `pnpm deps:check` enforces it. [ARCHITECTURE.md](ARCHITECTURE.md) explains how a web or mobile client gets added later without changing the core.

## Prerequisites

| Tool    | Version    | Notes                                                                                          |
| ------- | ---------- | ---------------------------------------------------------------------------------------------- |
| Node.js | 24 LTS     | Pinned in `.nvmrc`. With nvm, run `nvm use` in the repo                                        |
| pnpm    | 11.28.2    | Pinned in `package.json` (`packageManager`). An installed pnpm 11 switches to it automatically |
| Git     | any recent | Required for the git hooks                                                                     |
| Docker  | any recent | Runs the local Postgres (`docker-compose.yml`); not needed for `pnpm test`                     |

## Getting started

```sh
git clone git@github.com:guidugaich/ai-travel-agent.git
cd ai-travel-agent
nvm use
pnpm install   # also installs the git hooks
pnpm check     # runs every check CI runs
docker compose up -d   # starts the local Postgres, for `pnpm seed` and `pnpm bot`
```

## Commands

| Command                                                                 | What it does                                                                                                     |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                                                            | Everything below, in the same order as CI                                                                        |
| `pnpm format` / `pnpm format:check`                                     | Format with Prettier / verify formatting                                                                         |
| `pnpm lint`                                                             | ESLint with type-aware rules                                                                                     |
| `pnpm typecheck`                                                        | TypeScript in every workspace                                                                                    |
| `pnpm deps:check`                                                       | Enforce package boundaries with dependency-cruiser                                                               |
| `pnpm deps:graph`                                                       | Print the package dependency graph as Mermaid                                                                    |
| `pnpm test` / `pnpm test:watch` / `pnpm test:coverage`                  | Vitest                                                                                                           |
| `pnpm test:pg`                                                          | The tests, with the storage tests on the local Postgres instead of PGlite, as in CI                              |
| `pnpm secrets:check`                                                    | Scan the repo for committed secrets                                                                              |
| `pnpm seed`                                                             | Load `seed.json` into the local Postgres                                                                         |
| `pnpm bot`                                                              | Run the Telegram bot; settings come from `.env` (see `.env.example`)                                             |
| `docker compose --env-file .env.prod -f compose.prod.yml up -d --build` | Run the bot and its own Postgres in containers, as on the server                                                 |
| `pnpm eval [name]`                                                      | Score the models in `apps/evals/candidates.json` on the slice examples (calls real models, so it can cost money) |

## Settings

Two files with the same variables, both ignored by git: `.env` for your Mac (the bot, `pnpm seed`, `pnpm eval` and `docker compose` read it) and `.env.prod` for the server (`docker compose --env-file .env.prod -f compose.prod.yml` reads it). Copy `.env.example` to start either.

| Variable                       | `.env` (your Mac)                                | `.env.prod` (the server)                                 | What it's for                                                                                      |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `TELEGRAM_BOT_TOKEN`           | The dev bot's token                              | The prod bot's token                                     | From BotFather. Anyone who has it controls the bot                                                 |
| `ALLOWED_TELEGRAM_IDS`         | Your id                                          | Your id                                                  | Telegram ids that get answers, comma-separated. Leave it empty at first: the bot tells you your id |
| `POSTGRES_HOST`                | `localhost`                                      | `postgres`                                               | Where the bot finds the database. On the server, `postgres` is the Compose service's name          |
| `POSTGRES_PORT`                | `5432`                                           | `5432`                                                   | The database's port as the bot sees it; empty means 5432                                           |
| `POSTGRES_DB`, `POSTGRES_USER` | `dev`, `postgres`                                | `app`, `postgres`                                        | The database and user: Postgres creates them on first start, and the bot logs in with them         |
| `POSTGRES_PASSWORD`            | `dev` (your Mac's Postgres doesn't check it)     | `openssl rand -hex 24`                                   | Set by Postgres on first start, sent by the bot                                                    |
| `LLM_BASE_URL`, `LLM_MODEL`    | Ollama (`http://localhost:11434/v1`) or Scaleway | `https://api.scaleway.ai/v1`, `deepseek-v4.1-flash-1017` | The model, through any chat-completions API. Both empty means the stand-in model                   |
| `LLM_API_KEY`                  | For a hosted model                               | The server's own Scaleway key                            | The model provider's key                                                                           |
| `DAILY_TOKEN_CAP`              | Empty                                            | Empty                                                    | Tokens per user per UTC day before the bot refuses, 200,000 if empty                               |
| `SCW_SECRET_KEY`               | For evals                                        | Empty                                                    | The Scaleway key that `apps/evals/candidates.json` names                                           |

## Tooling and guardrails

| Tool                       | Guards against                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 6 (strict)      | Type errors. Packages get no Node types, so core stays portable to browsers and React Native                                                            |
| ESLint + typescript-eslint | `any`, non-exhaustive `switch`, and reading the system clock directly (`Date.now()`, `new Date()`): time must come from an injected clock               |
| Prettier                   | Formatting differences                                                                                                                                  |
| dependency-cruiser         | Forbidden imports: packages importing apps, core importing Telegram/HTTP/LLM-vendor/database libraries or Node built-ins, import cycles                 |
| Vitest                     | Regressions (tests arrive with slice 1)                                                                                                                 |
| secretlint                 | API keys, tokens and private keys in committed files                                                                                                    |
| lefthook                   | Runs the checks as git hooks. Pre-commit: format, lint and secrets on staged files, plus typecheck and tests. Pre-push: full lint, boundaries and tests |
| GitHub Actions             | The same `pnpm check` on a clean machine for every push to `main` and every pull request                                                                |

pnpm is configured not to run third-party install scripts.

## How it's built

Simplicity first: the simplest thing that works, with structure added only when a second real use appears. Each slice starts with a short spec listing example questions and their expected answers, then gets built test-first: a failing test, then the code that makes it pass. Decisions that are costly to reverse are recorded as Architecture Decision Records. The language-model layer is provider-agnostic: the agent talks to an LLM interface, and evals decide the model, including locally hosted ones.

Documentation:

- [ARCHITECTURE.md](ARCHITECTURE.md): the system map, with diagrams.
- [docs/product.md](docs/product.md) and [docs/roadmap.md](docs/roadmap.md): what we're building, and in what order.
- [docs/adr/](docs/adr/): Architecture Decision Records, the reasons behind each significant choice.
- [docs/learning/glossary.md](docs/learning/glossary.md): the AI-engineering and architecture concepts used here.
- [CLAUDE.md](CLAUDE.md): working rules for AI coding sessions in this repo.

## License

All rights reserved. A license has not been chosen yet.
