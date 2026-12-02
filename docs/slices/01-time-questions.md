# Slice 1: Time questions

**Status:** accepted on 2026-10-11 (D1–D7 decided; D9 at step 6; D8, D14 and D15 at step 7). In progress.

## What you can do after this slice

In Telegram, with a trip loaded from a seed file:

- Ask "what time is it?" or "what time is it in Kathmandu?"
- Tap **Share my location** (the most reliable way), or say where you are ("I'm in Lisbon"). What you say only counts when you haven't shared a location in the last 3 days, or your trip has moved you since.
- Ask "when is my next event?" or "what's on tomorrow?"
- Ask "when do I need to leave for it?" and get when to be at the airport (or station, or port), with the rule it used. How long it takes you to get there is never guessed.

Out of scope:

- Changing the plan (slice 2).
- Live location.
- Reminders.
- Other channels or languages.
- Web or mobile.
- Booking.

## Examples

These are the acceptance tests. Every value was computed with the time library chosen below.

**Default setup.** Unless an example says otherwise:

- **Now:** `2026-10-13T09:12:00Z` (Tue 13 Oct, 10:12 in Lisbon).
- **Your location:** you shared your location in Lisbon on 12 Oct.
- **Your trip, "US East Coast":** flight LIS → JFK, departing Wed 14 Oct 17:05 `Europe/Lisbon` and arriving 19:40 `America/New_York`, marked international. Only examples 3, 4, 6, 8, 9 and 10 use a trip. Examples 1, 2, 5, 7 and 11 need only the clock and your location.

| #   | You say                                                                                                                  | The bot must                                                                                             | Values the reply must contain                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | What time is it?                                                                                                         | Answer from the preamble                                                                                 | 10:12, Lisbon                                                                                             |
| 2   | What time is it in Kathmandu?                                                                                            | Call `time_in_zone` with `Asia/Kathmandu`                                                                | 14:57                                                                                                     |
| 3   | When is my next event?                                                                                                   | Call `get_next_event`                                                                                    | Wed 14 Oct, 17:05 Lisbon time (optional: tomorrow, 19:40 New York time, 7 h 35 min, in 1 day, 6 h 53 min) |
| 4   | When do I need to leave for it?                                                                                          | Call `get_next_event`; give the time to be at the airport with its day, never a travel time              | 14:05, Wed 14 Oct (optional: tomorrow, 3 h before an international flight, in 1 day, 3 h 53 min)          |
| 5   | I'm in Kathmandu now                                                                                                     | Call `set_my_location`; keep Lisbon, because you shared it in the last 3 days, and suggest sharing again | Lisbon, Share my location                                                                                 |
| 6   | What's on tomorrow? _(now: 00:30 Wed 14 Oct in Lisbon, `2026-10-13T23:30:00Z`)_                                          | Ask which day you mean; don't answer                                                                     | Wed 14 Oct, Thu 15 Oct                                                                                    |
| 7   | What time is it? _(nothing known about your location)_                                                                   | Ask where you are and point to the share button                                                          | (no time)                                                                                                 |
| 8   | What time is it? _(now `2026-10-15T14:00:00Z`; your flight landed in New York after you shared Lisbon)_                  | Use New York from the trip                                                                               | 10:00, New York (optional: based on your trip)                                                            |
| 9   | What time is it? _(now `2026-10-14T20:00:00Z`, mid-flight)_                                                              | Say you're in flight and give both times                                                                 | 21:00 Lisbon, 16:00 New York                                                                              |
| 10  | When does my flight land? _(trip: NRT → HNL, departing Mon 2 Nov 21:00 `Asia/Tokyo`, arriving 09:00 `Pacific/Honolulu`)_ | Call `get_next_event` with `kind: flight`                                                                | Mon 2 Nov, 09:00 Honolulu time                                                                            |
| 11  | I'm in Kathmandu now _(no shared location in the last 3 days)_                                                           | Call `set_my_location` with `Asia/Kathmandu` and confirm                                                 | Kathmandu, 14:57 (optional: based on what you said)                                                       |

Each example is checked three ways:

- **Unit tests** check the exact values the core computes.
- **Conversation tests** use a scripted fake model to check that the right tools are called and that the output check passes.
- **Evals** check that real models produce replies containing the listed values.

A model's wording varies from run to run, so replies are checked for their values, never for exact text.

### Time edge cases (unit tests on the core)

| Case                                                           | Input                                               | Expected                                                                    |
| -------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------- |
| Nonexistent time (clocks spring forward)                       | 2027-03-28 01:30 `Europe/Lisbon`                    | Seed loader rejects it, naming the event                                    |
| Ambiguous time (clocks fall back)                              | 2026-10-25 01:30 `Europe/Lisbon`                    | Seed loader rejects it, naming the event: the time happens twice that night |
| Duration across fall-back                                      | Sat 24 Oct 12:00 → Sun 25 Oct 12:00 `Europe/Lisbon` | 25 h, displayed as "1 day, 1 h" (not 24 h)                                  |
| Overnight flight in the week Europe and the US are out of sync | JFK Mon 26 Oct 18:30 → LIS Tue 27 Oct 06:15         | 7 h 45 min                                                                  |
| Date line, westbound                                           | NRT Mon 2 Nov 21:00 → HNL Mon 2 Nov 09:00           | 7 h (arrival's local time is earlier than departure's)                      |
| Date line, eastbound                                           | HNL Tue 3 Nov 13:00 → NRT Wed 4 Nov 17:30           | 9 h 30 min                                                                  |
| Offsets of 30 and 45 minutes                                   | `2026-10-13T09:12:00Z`                              | Kolkata 14:42, Kathmandu 14:57, Eucla 17:57, Chatham 22:57                  |
| A zone whose rules changed (Mexico dropped DST in 2022)        | 2027-04-10 12:00 `America/Mexico_City`              | UTC−06:00, so `18:00Z`                                                      |
| "Tomorrow" late in the evening                                 | 23:59 Tue 13 Oct, Lisbon                            | Wed 14 Oct, no question                                                     |
| "Tomorrow" just after midnight                                 | 00:30 Wed 14 Oct, Lisbon                            | Ambiguous: offer Wed 14 Oct and Thu 15 Oct                                  |

## Time rules

**Storage.** An event's time is stored as local wall time plus an IANA zone (`2026-10-14T17:05` + `Europe/Lisbon`), which is what the ticket says. Times that don't exist or happen twice (in the hour when clocks change) are refused, with an error naming the event. Instants, durations and "time until" are computed when needed, never stored.

**Your current timezone, decided in code:**

1. **A shared location from the last 3 days wins** (_high_ confidence), unless your trip moved you after you shared it (for example, a flight landed in another zone). While it holds, what you _say_ ("I'm in Madrid") doesn't change your location; the bot suggests sharing again if you've moved.
2. **Otherwise, the newest evidence wins** (_medium_ confidence). It can be an older shared location, something you said ("I'm in Lisbon"), or your trip (an arrival, or a stay covering now). The reply says which one it used: "based on what you said", "based on your trip".
3. **Between a flight's departure and its arrival,** if that's the newest evidence, you're _in flight_: answer with both local times.
4. **Otherwise the timezone is _unknown_:** ask, and point to the share button.

**Ambiguity, where the bot asks instead of guessing:**

- "Today" or "tomorrow" between 00:00 and 03:59 your time.
- A weekday name that is today ("Friday?" asked on a Friday): today, or next week?
- An unknown timezone.

**Be there by:** the event start, minus the time below.

| Event                | Be there before the start |
| -------------------- | ------------------------- |
| International flight | 3 h                       |
| Domestic flight      | 2 h                       |
| Ferry                | 45 min                    |
| Train                | 20 min                    |
| Bus                  | 15 min                    |
| Anything else        | 0                         |

The app doesn't know how long it takes you to get there: that depends on where you are, how you travel, traffic and the weather. So it never guesses. The reply gives the time to be there and the rule it used, and when to leave is yours to judge. Real travel times need live routing, which is on the roadmap. If that time has already passed, the reply says how late it is and how long until the event.

**Formatting** (always done by code):

- **Times:** 24-hour, "17:05".
- **Places:** the IANA city with spaces, "New York".
- **Dates:** "Wed 14 Oct", with the year added when it isn't the current one.
- **Relative days:** "today", "tomorrow" or "yesterday", in your local date.
- **Durations:** "1 day, 6 h 53 min".
- **Language:** English only. All user-facing strings live in one place, so other languages can be added later.

## Tools the model can call

Each tool is a thin wrapper over one core function. Inputs are validated with zod. Results include ready-to-say `display` strings, so the model only ever repeats values.

| Tool              | Input                                                   | Returns                                                                                                                                                          |
| ----------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `time_in_zone`    | `zone`, a valid IANA name                               | Local time, date and city in that zone                                                                                                                           |
| `set_my_location` | `zone`, `place_name`                                    | Stores what you said, and whether it's in effect (a shared location from the last 3 days takes priority), plus its local time now                                |
| `get_next_event`  | optional `kind` (`flight`, `train`, …), for "my flight" | The next event, or the next of that kind: start and end in their own zones, duration, relative day, time until, and when to be there with its rule (`beThereBy`) |
| `events_on_day`   | `day`: `today`, `tomorrow`, a weekday or `YYYY-MM-DD`   | That day's events, _or_ `ambiguous` with options to offer you                                                                                                    |

These don't go through the model at all; the Telegram adapter calls the core directly:

- **"Share my location" button:** always visible under the message box. It sends coordinates, which code turns into a zone (see D5). Coordinates aren't stored. The place is named after the zone's main city, so a share from Porto reads "Lisbon time"; at sea it's the offset from UTC ("UTC-03:00"). The bot confirms a new share; live location updates are saved without a reply.
- **Identity and allowlist:** checked on every update.

**The output check.** Before a reply is sent, code finds every time, date, duration and relative day in it ("13:35", "Wed 14 Oct", "3 h", "tomorrow"). Each one must appear in this turn's tool results or in the preamble. If one doesn't, the model gets one retry with feedback, within the same 8-call limit. If it fails again, the bot sends the computed values in a plain, code-formatted reply. The check is strict about form ("3 hours" fails when the tool said "3 h"), so the model learns to copy values exactly, and it matches durations whole: "6 h" taken from "1 day, 6 h 53 min" fails.

## Data (only what slice 1 uses)

Everything below is stored in Postgres as ordinary tables, one row per trip, event and so on. JSON is used only for the seed file.

- **User:** id, Telegram id.
- **Location state:** user, source (`shared_location` or `user_said`), zone, place name, when. The latest of each source is kept.
- **Trip:** id, user, title, start date, optional end date, members (just the owner for now).
- **Event:** id, trip, kind (`flight`, `train`, `bus`, `ferry`, `stay`, `activity`, `call`), title, start and end as wall time plus zone. Flights also have from/to airport codes and `international`.
- **Conversation:** the last 20 messages per user, yours and the bot's. Tool calls and their results aren't kept: they hold values like "in 2 h" that go stale, so the model calls tools again each turn. Older messages are deleted. Anything worth keeping is saved through a core service, never left only in the chat.
- **Usage:** tokens used per user on the current UTC day, for the cap (step 7C). Earlier days are deleted; the logs keep the token history.

**Seed file.** Until slice 2 lets you create trips by chat, this is how a trip gets into the database. You run `pnpm seed`, which:

1. Reads `seed.json` and checks its shape with zod. Unknown fields are refused, so a misspelt optional field can't be silently ignored.
2. Calls the core's `importTrips` service. That's the same validation that trips created by chat will go through in slice 2, so the import is just another driving adapter.
3. _Replaces_ your trips, in one transaction. If any event is invalid, nothing changes and the error names the event, for example "event 'Flight LIS → JFK', start: 2027-03-28T01:30 doesn't exist in Europe/Lisbon (clocks jump forward)".

Editing the file and running `pnpm seed` again brings the database back in line with it. The import runs only when you start it, never when the bot starts, and it's retired once slice 2 exists. The bot only ever reads the database, never the file. Tests don't read `seed.json`; each test builds its own made-up trip and sets a fake clock.

`seed.json` holds your real Telegram id, so git ignores it. The committed [`seed.example.json`](../../seed.example.json) shows the format, which matches the core's trip types, and a test keeps it valid. Copy it to `seed.json` and edit your copy. The bot uses the real clock, so set the dates in the future before you run `pnpm seed`.

**Opening the database.** Locally, Postgres runs in Docker (`docker compose up -d`, see D14), and the `POSTGRES_*` settings in `.env` point to it. Every program that opens it (`pnpm seed` and the bot) first applies any migrations it hasn't run yet and logs which it applied, or that none were needed; if nothing answers, the error says how to start it. Several programs can be connected at once, psql included. Tests use PGlite in memory, or a real Postgres when `TEST_DATABASE_URL` is set, as in CI. Until 7A, the dev database was PGlite in `.data/pglite/`, with a lock file so only one program opened it.

## Safety and cost

- **Allowlist:** only Telegram ids listed in `ALLOWED_TELEGRAM_IDS` get answers. Everyone else gets one polite refusal that tells them their Telegram id, which is how you find yours. Group chats are ignored.
- **Daily token cap:** `DAILY_TOKEN_CAP` per user, 200,000 by default. Over the cap, the bot says so and states when the cap resets, in your local time, computed by code.
- **The agent loop stops after 8 model calls** per message.
- **Secrets live in `.env`,** which git ignores. `.env.example` lists the variable names.
- **No message text in logs.** Logs record ids, tool names, token counts and timings.

## Decisions

Each one was checked on 2026-10-11 against the npm registry, the official docs, or a quick experiment.

| #   | Decision                   | Recommendation                                                                                                                                                                                                          | Why                                                                                                                                                                                                               | Alternatives                                                                                                                                                                                        |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Time library               | **`temporal-polyfill` 1.0.5** (the Temporal standard; Node 24 doesn't have it built in yet)                                                                                                                             | Tested: with `disambiguation: "reject"` it refuses both nonexistent and ambiguous times, which is our "ask, don't guess" rule. Separate types for wall times, zoned times and instants.                           | Luxon 3.7: in the same test it silently moved 01:30 to 02:30 and silently picked one of two 01:30s                                                                                                  |
| D2  | Storage                    | **Postgres: managed in production, PGlite (Postgres running inside Node) for tests**, decided 2026-10-11, see [ADR 0003](../adr/0003-postgres-with-pglite-for-tests.md). Local dev used PGlite too, until D14           | The industry standard, ready for future clients without a migration. PGlite keeps `pnpm test` self-contained: no Docker, no server.                                                                               | Postgres in Docker for tests (Docker must be running); SQLite built into Node (needs a disk and backups on the host, likely migration later)                                                        |
| D3  | Telegram                   | **grammY 1.46, using long polling** (our process asks Telegram for new messages)                                                                                                                                        | TypeScript-first and actively maintained. Long polling needs no public URL or HTTPS certificate, and works the same on your laptop and on a server.                                                               | Webhooks: need a public HTTPS endpoint; can switch later without touching the core                                                                                                                  |
| D4  | Calling LLMs               | **Our `LlmClient` port, plus one adapter for the "OpenAI-compatible chat completions" format, using plain `fetch`**                                                                                                     | One adapter reaches local models through Ollama and hosted models through gateways or providers' own compatible endpoints. Plain `fetch` lets you see exactly what's sent. To verify with real calls at step 6.   | A provider SDK or a multi-provider library: hides the HTTP you're learning about                                                                                                                    |
| D5  | Coordinates → timezone     | **`geo-tz` 8.1** in the Telegram adapter                                                                                                                                                                                | Accurate. 74 MB, which is fine on a server, and it stays out of the core.                                                                                                                                         | `@photostructure/tz-lookup`: 88 KB, but its README says about 30% of random points don't match the accurate result                                                                                  |
| D6  | "I'm in Lisbon" → timezone | **The model proposes an IANA zone, code checks it's real, and the reply echoes the zone and its local time**                                                                                                            | Simple. A wrong guess is visible right away ("Lisbon, 10:12 now"). And a shared location from the last 3 days always takes priority.                                                                              | A city database: add it if evals show mistakes                                                                                                                                                      |
| D7  | Seed format                | **JSON, validated with zod**                                                                                                                                                                                            | No extra dependency                                                                                                                                                                                               | YAML: friendlier to write, but adds a dependency                                                                                                                                                    |
| D8  | Hosting                    | **Your own server (a VPS) on Hetzner Cloud**, to learn how to run one, decided 2026-11-25: about €10/month with backups, paid from your business's EUR account (see 7B)                                                 | Prices change. The constraints: EU, under $20/month, an always-on app process, and Postgres with backups.                                                                                                         | —                                                                                                                                                                                                   |
| D9  | Models                     | **`gpt-oss:20b`, run locally through Ollama**, chosen on 2026-11-25 by the eval scorecard (47/55, a median of 6.7 s). Two other local models were dropped; hosted models weren't compared yet, by your choice (see D15) | Data, not opinion                                                                                                                                                                                                 | —                                                                                                                                                                                                   |
| D10 | Database access            | **Plain SQL in the database adapters**, one file per port, no ORM or query builder                                                                                                                                      | You see exactly what's sent, as with plain `fetch` in D4. Rows become domain types in one place                                                                                                                   | Drizzle or Kysely: typed queries, but another layer to learn                                                                                                                                        |
| D11 | Migrations                 | **Numbered `.sql` files and a small runner** that records which have run, each in a transaction                                                                                                                         | Plain SQL, no tool to learn                                                                                                                                                                                       | node-pg-migrate, dbmate                                                                                                                                                                             |
| D12 | Times in the database      | **Event times as text plus the zone**, exactly as the core uses them. Trip dates use `date`, read back as text                                                                                                          | Drivers turn Postgres dates and timestamps into JS `Date` objects in some zone. Tested: PGlite returned the date `2026-10-14` as midnight UTC                                                                     | `timestamp` columns with custom parsers                                                                                                                                                             |
| D13 | Travel time to the airport | **Never estimated.** Leave-by questions get the time to be there: the start minus a rule per event type. The rule is in the tool result, for when you ask why.                                                          | It depends on where you are, how you travel, traffic and the weather, so a saved number was wrong most of the time. In the evals, gpt-oss also passed the saved number as if you had said it.                     | Saved travel times (built, then removed on 2026-11-18); asking every time; live routing (later)                                                                                                     |
| D14 | Local dev database         | **Postgres 18 in Docker, through the `pg` driver. PGlite stays, for tests only**, decided 2026-11-25                                                                                                                    | Dev runs the production driver every day, so driver differences show up before production. Several programs can connect at once: no lock, and psql or a database GUI works while the bot runs                     | PGlite for dev (the 5A lock; nothing else can look while the bot runs); Postgres in Docker for tests too (Docker must run for every `pnpm test` and git hook, and each test needs a clean database) |
| D15 | The deployed bot's model   | **DeepSeek V4.1 Flash (`deepseek-v4.1-flash-1017`) on Scaleway Generative APIs, Paris**, decided 2026-11-30 by the evals: 55/55, a median of 1.6 s, about €2 per 1,000 messages                                         | Ollama on your Mac can't answer while the laptop is off, and a GPU server for a 20B model is likely far over the $20/month budget (the 7B price check confirms). The same model keeps the eval results meaningful | Another hosted model, chosen by the evals; a tunnel to Ollama on your Mac (needs the laptop on); postponing the deploy                                                                              |

D10–D12 were added on 2026-11-15, during step 3, D13 on 2026-11-18, during step 6, D14 on 2026-11-25, during step 7, and D15 was proposed then. D1 is costly to reverse, so it also has [ADR 0004](../adr/0004-temporal-for-time.md).

## Build order

Each step ends with tests passing, and something you can see.

1. ✅ **Time functions** in `packages/core`: wall time ↔ instant, durations, relative days, formatting, leave-by. Done when the edge-case table passes.
2. ✅ **Domain and core services:** the trip import (rejecting bad times), timezone resolution, the services, an in-memory repository for tests. Done when examples 1–11 pass at the core level.
3. ✅ **Storage:** Postgres adapters for users, trips and location state, tested on PGlite; schema migrations; the `pnpm seed` import, with the seed file's zod schema.
4. ✅ **The agent loop:** the LLM port, the tools, the preamble, the output check, and conversation history, all tested with a scripted fake model. The LLM port reports token counts from the start. Done when the conversation tests for examples 1–11 pass.
5. ✅ **Telegram:** grammY with long polling, the share button, the allowlist (5B), and `pnpm bot` (5C). A lock on `.data/` (5A), because PGlite lets a second program open the same folder and silently loses its writes (tested on 0.5.16): with the bot running, `pnpm seed` must refuse. Done when you can chat with your bot locally using the fake model's answers. You'll need to create the bot with BotFather.
6. ✅ **Real models:** the OpenAI-compatible adapter (6A, in `packages/openai-compatible`), used by `pnpm bot` when `LLM_BASE_URL` and `LLM_MODEL` are set (6B), and `pnpm eval` in `apps/evals` (6C), producing a scorecard (pass rate, latency, cost per conversation, data terms) for the candidates. You pick the model (6D). Also check:

   - that each provider accepts the tool schemas zod generates (they include `$schema` and a very large `maximum`);
   - that the evals catch values used in the wrong place: the output check only proves a value came from our code, so a reply giving the arrival time as the departure passes it;
   - how the output check's fallback reply (a code block) looks in Telegram, since the stand-in model never triggers it.

   Local models so far (2026-11-18, a 36 GB Mac, Ollama 0.40.16 started with `OLLAMA_CONTEXT_LENGTH=8192`):

   - `qwen3.6:35b` doesn't fit: Ollama's MLX runner grew to 31 GB and the Mac swapped, so calls timed out. Dropped.
   - `qwen3.6:27b` (18 GB) fits but is too slow for chat: a median of 45.7 s per conversation, and several runs over the 60-second limit. Its answers were often good. Dropped.
   - `gpt-oss:20b` (14 GB) fits, with a median of 3.6–5.2 s per conversation. Pass rate 16/33, then 24/33 after rewording the tool descriptions and naming the exact "based on …" phrases in the preamble.

   In Telegram (2026-11-25), gpt-oss answered "be at the airport by **14:05** Rome time (based on your shared location)": the right time, but no day, Markdown that Telegram shows as-is, and the "based on" phrase on an event's time. The fix is three general preamble rules (every time with its date, no Markdown, "based on" only for where you are), not wording for this one question. Example 4 now checks the facts (14:05 and the date), not the rule's wording.

   With those rules: 45/55, example 4 at 4/5. But "with its relativeDay too" made gpt-oss add "today" to the current time, which the context doesn't give, so the output check rejected it: all 4 fallbacks and 4 retries, and a median of 7.1 s. The rule now says "today" or "tomorrow" only where a relativeDay gives it. In 3 of 5 runs, example 4 also said "leave by 14:05", which assumes no travel time (D13), so the eval now excludes it and the tool description says beThereBy isn't when to leave.

   The next round: 47/55, with 5 of the 8 failures a missing "based on" phrase in examples 8 and 11. Those two examples no longer require it (2026-11-25); in example 11 it only repeats what you just said.

   **Closed on 2026-11-25.** You chose `gpt-oss:20b`, run locally (6D, see D9). In Telegram it answered "You need to be at the airport by 14:05 Rome time on Thu 26 Nov (tomorrow)." The Telegram adapter now removes Markdown bold (`**`), which gpt-oss writes even when told not to. Of the checks above: tool schemas wait for the first hosted model (7B); values in the wrong place are covered for leave-by (example 4), with no general check; the fallback's look in Telegram moves to 7A.

7. **Deploy:** done when the bot runs while your laptop is off. _Draft of 2026-11-25, for your review._
   - ✅ **7A. Postgres in Docker for local dev (D14).** Done on 2026-11-25: `pnpm test:pg` and CI (the storage tests on a Postgres 18.7 service container) pass, and the bot answered from the Docker database while DBeaver read it.
     - A `docker-compose.yml` with one Postgres 18 service, the version PGlite 0.5.16 runs. It listens on `127.0.0.1:5432` only and keeps its data in a Docker volume. `docker compose up -d` starts it.
     - The five standard Postgres settings (`POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) in `.env`, listed in `.env.example`: Postgres creates its database from them and the bot connects with them, the same in `.env.prod` on the server. `pnpm bot` and `pnpm seed` connect with the `pg` driver and apply migrations on start, as now.
     - The storage code moves from PGlite's API to a small interface of the three calls it uses: `query`, `exec` and `transaction`. One implementation wraps `pg`; the other wraps PGlite, which tests keep using in memory.
     - Deleted: the lock from 5A and its tests, and `.data/pglite/`. Several programs can be connected at once, psql and database GUIs included.
     - Tests for the `pg` side: the storage tests also run against the Docker Postgres when `TEST_DATABASE_URL` is set, and always in CI, which starts a Postgres service for the job. That's where driver differences show up, such as how each returns `bigint` and timestamps.
     - Your dev data doesn't move: run `pnpm seed` again, and the chat history starts empty.
     - ADR 0003 gets an update, and so do the README, ARCHITECTURE.md and the glossary.
     - The fallback reply in Telegram (from step 6): the bot sends plain text, so its code block shows as typed: three backticks around raw JSON, including `now` in UTC. It's correct but unfriendly, and rare (0–4 of 55 eval runs). Left as is for now.
   - **7B. Host and model (D8, D15).** A fresh price check for the host: EU, under $20/month, an always-on process. The model must answer while your laptop is off, so it can't be Ollama on your Mac. Whichever provider serves it gets scored with `pnpm eval` first.

     **Decided on 2026-11-25: your own server, to learn how to run one (D8).** Managed hosts were compared first, from each provider's own pricing and docs pages on 2026-11-25 (Scaleway's pages refused automated reading, so its row is unverified):

     | Host (EU region)              | Per month                                                                                                         | Backups                                                                                     | Catch                                                                                                          |
     | ----------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
     | **Render** (Frankfurt)        | $13: a $7 background worker (512 MB) and $6 Postgres (256 MB), Hobby workspace $0                                 | Point-in-time restore for 3 days, plus daily backups kept 7 days                            | Included storage isn't stated (extra is $0.30/GB). DPA listed on every plan. The region can't be changed later |
     | Fly.io (Frankfurt, Amsterdam) | About $6–7: a 256 MB machine (from $2.19) and the $4 Developer Postgres, mostly covered by a $5 monthly allowance | Developer: one daily backup, kept 1 day, no point-in-time restore. 10 days needs Basic, $38 | The Developer database pauses after 15 minutes without connections and takes 15–25 s to wake. DPA by email     |
     | Railway (Amsterdam)           | About $5–10, by usage ($5 Hobby includes $5)                                                                      | Its docs call backups "still under development"; whether Hobby has them is unclear          | Postgres is a template it calls unmanaged. No DPA found                                                        |
     | Scaleway (Paris)              | About €11 for the smallest database, plus compute                                                                 | Unverified                                                                                  | An EU company, so no transfer question at all                                                                  |

     Your own server, from each provider's own pages on 2026-11-25. Both are German companies with EU data centres, and either server is far bigger than the bot and Postgres need (a few hundred MB together):

     |                                       | **Hetzner Cloud**                                                                                                                                                             | Contabo                                                                                                                                                                           |
     | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
     | Smallest fitting server               | CX23: 2 vCPU, 4 GB RAM, 40 GB NVMe, €5.99/month excl. VAT, public IPv4 included (Nuremberg, Helsinki). The page showed it as "currently unavailable", so check in the console | Cloud VPS 4: 4 vCPU, 8 GB RAM, 100 GB SSD, €4.40/month incl. VAT on a 24-month term (a Black Friday price), €5.50 otherwise; a setup fee on monthly contracts (amount not stated) |
     | Billing                               | By the hour, no contract                                                                                                                                                      | Monthly, or cheaper on 12 or 24 months                                                                                                                                            |
     | Firewall in the dashboard             | Yes, free and stateful; blocks all inbound traffic until a rule allows it                                                                                                     | Yes, free; rule details not published                                                                                                                                             |
     | Whole-server backups                  | 7 daily copies, from €1.10/month                                                                                                                                              | "Auto Backup": daily, kept 10 days; price unclear                                                                                                                                 |
     | Off-server storage for database dumps | Storage Box BX11: 1 TB, €3.20/month, SFTP/rsync, automatic snapshots (setup fee not shown)                                                                                    | Object Storage, S3-compatible: from €2.49/month, for existing customers                                                                                                           |
     | DPA (Art. 28)                         | Not found on the pages read; check the console                                                                                                                                | Not found on the pages read                                                                                                                                                       |
     | About                                 | ~€10/month excl. VAT with backups and the Storage Box                                                                                                                         | ~€8–10/month, depending on the backup add-on and term                                                                                                                             |

     **Recommendation: Hetzner.** Hourly billing with no contract means you can build the server, break it and build it again while learning, paying cents. Its firewall and backups are documented, and the Storage Box is a separate product for the off-server copies. Contabo gives more CPU and RAM per euro, which the bot doesn't need, and its best price needs a 24-month term.

     **Chosen: Hetzner** (2026-11-25), paid from your business's EUR account. Brazil was considered too: since the EU–Brazil adequacy decisions of January 2026 it's just as fine for privacy, and Magalu Cloud (R$45/month, billed per second, with a nota fiscal) was the best fit there. Hetzner won on maturity and documentation.

     The work that comes with your own server (managed hosts do it for you):

     - **Once:** SSH keys only (no passwords, no root login), a normal user with `sudo`, the provider's firewall letting in only SSH, automatic security updates (`unattended-upgrades`), Docker, and the app as a production Compose file. Postgres is published only on the server's loopback address (`127.0.0.1:5433`), reached through an SSH tunnel: a port Docker publishes on all addresses would skip Ubuntu's own firewall.
     - **Backups:** a nightly `pg_dump`, compressed and encrypted (it holds personal data), copied off the server, with old copies deleted on a schedule and one test restore into a scratch database.
     - **Knowing when something's wrong:** Docker log rotation so logs can't fill the disk, and a heartbeat to a free monitoring service, so silence sends you an email.
     - **Ongoing, about 30 minutes a month:** check the backup heartbeat, update Docker, Postgres's minor version and Node, repeat a test restore every few months, and dump and restore for a Postgres major upgrade about once a year.
     - **Moving to a managed host later** costs an evening: a dump and restore, and new `POSTGRES_*` settings.

     Models: `gpt-oss-20b`, the model the evals chose, from a provider that keeps the data in the EU:

     | Provider                     | Per million tokens (in / out)                  | Data terms                                                                                                                                                                                                                   |
     | ---------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
     | OVHcloud AI Endpoints        | $0.05 / $0.18, from its own model list         | Hosted in the EU by an EU company; "zero data retention" beyond billing; never used for training. But activating a project needs $100 of prepaid credit, lost if unused within 13 months (2026-11-30)                        |
     | Nebius Token Factory         | Not readable without an account                | Shared endpoints run in a "Global" region; EU-only needs a dedicated endpoint. Inputs may be stored in Finland unless you opt out                                                                                            |
     | **Scaleway Generative APIs** | Pay as you go, the first 1 million tokens free | Paris; zero retention by default (failed requests kept up to 2 weeks); never used for training. No `gpt-oss-20b`, and `gpt-oss-120b` can't call tools through chat completions. Mistral, Qwen, DeepSeek and Gemma models can |

     At the bot's measured size (about 3,200 tokens in and 400 out per message), OVHcloud costs about $0.0002 a message: around 20 cents per 1,000 messages. A full eval run costs a few cents.

     **Evals on Scaleway** (2026-11-30): OVHcloud's prepayment is out of proportion for evals that cost cents, so five Scaleway models are scored against the local `gpt-oss-20b` (47/55). The evals send only made-up data.

     Results (2026-11-30, 55 conversations each, Scaleway's own catalogue prices): Mistral Medium 3.5 55/55 (all first try, 0.9 s, €3.31 per 1,000 messages); **DeepSeek V4.1 Flash 55/55** (53 first try, 1.6 s, €2.07); Qwen 3.6 35B 52/55 (€1.48); local `gpt-oss-20b` 50/55 (6.2 s); Gemma 4 26B 46/55 (€0.70); Mistral Small 3.2 36/55 (€0.33). The whole run used about 700,000 tokens (€0.43), inside the free first million. You chose DeepSeek over Mistral Medium: equally accurate and about a third cheaper. Example 7's check on the word "where" is stricter than the spec: Qwen failed it by asking for your city instead.

   - ✅ **7C. The daily token cap** and its usage counter, as in "Safety and cost". Built on 2026-11-30, test-first, as drafted; you approved the recommendations. Tried in Telegram with `DAILY_TOKEN_CAP=1`: the second message was refused with the reset time.
     - **What counts:** every token of every model call for your message, in and out, as the logs already add them up.
     - **Which day:** the UTC calendar day, so the cap resets at 00:00 UTC. The refusal states that moment in your local time. Your local midnight would read more naturally, but your timezone changes when you travel: a flight east or west could give you a second allowance, or cut one short.
     - **When:** before the model is called. The message that crosses the cap still gets its full answer; the next one is refused, without calling the model. For example: "You've reached today's limit. It resets at 01:00 Lisbon time, in 14 h 48 min." Times are computed by code, as everywhere else. The refusal isn't added to the conversation history, and the log line's outcome is `capped`.
     - **Where it lives:** the agent package, which already counts the tokens. A `UsageStore` port next to the conversation store, a Postgres adapter in the bot, and migration `004-usage.sql`: one row per user and day, deleted with the user. Only today's row is kept, because the logs already hold the token history.
     - **Setting:** `DAILY_TOKEN_CAP`, 200,000 by default. With DeepSeek, that's about 65 messages, or €0.13, per user per day.
     - **Example 12, for the tests:** now `2026-10-13T09:12:00Z`, you shared Lisbon, and you've used 200,000 tokens today. Any message gets "01:00 Lisbon time" and "14 h 48 min", and the model isn't called. With no known location, it says "00:00 UTC".
   - **7D. Deploy on your server:** a `Dockerfile` for the bot, a production Compose file, the server set up as in 7B, encrypted off-server backups with one test restore, and a short runbook in `docs/` with each procedure. Migrations apply on start, as now. Done when the bot answers while your laptop is off, and a restore has worked once. _Plan drafted on 2026-11-30, for your review._ In order, one task at a time:
     1. ✅ **In the repo:** a `Dockerfile` for the bot (Node 24, production dependencies only, no build step) and a production Compose file:
        - Postgres 18.7 with a password, published only on the machine's loopback address (`127.0.0.1:5433`, so it doesn't clash with the dev database's 5432);
        - the bot;
        - both restarting by themselves, with log rotation so logs can't fill the disk.

        You try both on your Mac first. Done on 2026-12-02: `Dockerfile`, `.dockerignore` and `compose.prod.yml`; on your Mac the image built, the migrations ran on the containerised Postgres, the seed ran in a one-off container, and the bot answered.

     2. ✅ **A second Telegram bot, for production,** from BotFather. Telegram lets only one program at a time poll a bot, so the server gets its own. Your existing `@guitravelagentbot` stays the dev bot on your Mac (its token in `.env`), and the new one's token goes in `.env.prod`. Both files hold the same variables with different values.
     3. ✅ **The server:** a Hetzner CX23 (or the Arm-based CAX11) with your SSH key, behind Hetzner's firewall letting in SSH only. Done on 2026-12-02: a CAX11 in Helsinki (the x86 types were sold out), Ubuntu 26.04.1 LTS, Hetzner's daily server backups on; SSH with your key works.
     4. ✅ **Hardening:** a user with `sudo`, SSH keys only (no password or root login), automatic security updates, and Docker. Done on 2026-12-02:
        - your own user with `sudo`; Docker runs through `sudo` rather than the `docker` group, which Docker's docs say grants root-level privileges;
        - SSH keys only and no root login, in `/etc/ssh/sshd_config.d/10-hardening.conf` (for SSH the first value read wins, so it sorts before the provider's `50-…`);
        - Ubuntu's automatic security updates were already on; a reboot at 04:00 UTC when an update needs one, in `/etc/apt/apt.conf.d/52auto-reboot`;
        - Docker 29.10.1 and Compose v5.8.1 from Docker's apt repository. `unattended-upgrades` covers Ubuntu's own packages only, so Docker is updated by hand with `apt upgrade`.
     5. **Deploy:**
        - the repo cloned over HTTPS: it's public, so the server needs no key (a read-only deploy key if it ever goes private);
        - `.env.prod`, readable only by you, with its own Scaleway key for an "IAM application" (Scaleway's advice for production) and no one-month expiry;
        - `docker compose up -d --build`;
        - the seed import run inside the container.

        Updating later is `git pull` and the same command. Building on the server is the simplest way; building in CI and pulling from an image registry can come later.

     6. **Backups:**
        - **The tool:** `restic`, a standard backup tool that encrypts, sends copies to a Hetzner Storage Box over SSH, and deletes old ones (7 daily, 4 weekly).
        - **Every night:** a cron job pipes `pg_dump` into restic, then pings a free monitoring service such as healthchecks.io, which emails you when the pings stop.
        - **The proof:** one test restore into a scratch database.
     7. **The runbook,** `docs/runbook.md`: each procedure written down as you do it (deploy, update, restore, rotate a secret).

     The database is never on the network: the bot reaches it inside Docker's own network, you reach it through an SSH tunnel (for DBeaver or psql), and only the connections to Telegram and Scaleway leave the server, both over HTTPS.
