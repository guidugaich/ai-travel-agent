import type { Result } from "@ai-travel-agent/core";
import { z } from "zod";
import type { DatabaseSettings } from "./db/database.ts";

export interface Config {
  readonly token: string;
  readonly allowedTelegramIds: ReadonlySet<number>;
  readonly database: DatabaseSettings;
  /** Tokens per user per UTC day; see the agent's AgentDeps. */
  readonly dailyTokenCap: number;
  /** Null means the stand-in model. */
  readonly llm: {
    readonly baseUrl: string;
    readonly model: string;
    readonly apiKey?: string;
  } | null;
}

/** The standard Postgres variables: Postgres creates its database from them, and the bot connects with them. */
const databaseSettings = z.object({
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number().int().positive().default(5432),
  POSTGRES_DB: z.string(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
});

const settings = databaseSettings.extend({
  TELEGRAM_BOT_TOKEN: z
    .string()
    .regex(/^\d+:[\w-]+$/, "Expected the token BotFather gave you, like 123456:ABC-xyz"),
  ALLOWED_TELEGRAM_IDS: z
    .string()
    .default("")
    .transform((ids) =>
      ids
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id !== "")
        .map(Number),
    )
    .pipe(z.array(z.int().positive())),
  DAILY_TOKEN_CAP: z.coerce.number().int().positive().default(200_000),
  LLM_BASE_URL: z.url().optional(),
  LLM_MODEL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
});

type Env = Readonly<Record<string, string | undefined>>;

/** The bot's settings, from environment variables (`pnpm bot` loads them from .env). */
export function loadConfig(env: Env): Result<Config, string> {
  const parsed = settings.safeParse(given(env));
  if (!parsed.success) return invalid(z.prettifyError(parsed.error));

  const { LLM_BASE_URL: baseUrl, LLM_MODEL: model, LLM_API_KEY: apiKey } = parsed.data;
  if ((baseUrl === undefined) !== (model === undefined)) {
    return invalid("Set both LLM_BASE_URL and LLM_MODEL, or neither to use the stand-in model.");
  }
  return {
    ok: true,
    value: {
      token: parsed.data.TELEGRAM_BOT_TOKEN,
      allowedTelegramIds: new Set(parsed.data.ALLOWED_TELEGRAM_IDS),
      database: toDatabase(parsed.data),
      dailyTokenCap: parsed.data.DAILY_TOKEN_CAP,
      llm:
        baseUrl === undefined || model === undefined
          ? null
          : { baseUrl, model, ...(apiKey === undefined ? {} : { apiKey }) },
    },
  };
}

/** Only the database settings, for programs such as `pnpm seed`. */
export function loadDatabaseConfig(env: Env): Result<DatabaseSettings, string> {
  const parsed = databaseSettings.safeParse(given(env));
  return parsed.success
    ? { ok: true, value: toDatabase(parsed.data) }
    : invalid(z.prettifyError(parsed.error));
}

function toDatabase(data: z.output<typeof databaseSettings>): DatabaseSettings {
  return {
    host: data.POSTGRES_HOST,
    port: data.POSTGRES_PORT,
    database: data.POSTGRES_DB,
    user: data.POSTGRES_USER,
    password: data.POSTGRES_PASSWORD,
  };
}

// `NAME=` in .env means "not set".
function given(env: Env): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ""));
}

function invalid(problems: string): Result<never, string> {
  return {
    ok: false,
    error: `Missing or invalid settings:\n${problems}\nCopy .env.example to .env and fill it in.`,
  };
}
