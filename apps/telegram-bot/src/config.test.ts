import { describe, expect, test } from "vitest";
import { loadConfig, loadDatabaseConfig } from "./config.ts";

const database = {
  POSTGRES_HOST: "localhost",
  POSTGRES_PORT: "5432",
  POSTGRES_DB: "dev",
  POSTGRES_USER: "postgres",
  POSTGRES_PASSWORD: "dev",
};
const settings = {
  host: "localhost",
  port: 5432,
  database: "dev",
  user: "postgres",
  password: "dev",
};
const telegram = {
  TELEGRAM_BOT_TOKEN: "123:fake-token",
  ALLOWED_TELEGRAM_IDS: "4242",
  ...database,
};

describe("loadConfig", () => {
  test("reads the token, the allowed Telegram ids and the database settings", () => {
    expect(
      loadConfig({
        TELEGRAM_BOT_TOKEN: "123:fake-token",
        ALLOWED_TELEGRAM_IDS: "4242, 9999",
        ...database,
      }),
    ).toEqual({
      ok: true,
      value: {
        token: "123:fake-token",
        allowedTelegramIds: new Set([4242, 9999]),
        database: settings,
        dailyTokenCap: 200_000,
        llm: null,
      },
    });
  });

  test("an empty allowlist is fine: the bot refuses everyone, and tells them their id", () => {
    expect(
      loadConfig({ TELEGRAM_BOT_TOKEN: "123:fake-token", ALLOWED_TELEGRAM_IDS: "", ...database }),
    ).toMatchObject({ ok: true, value: { allowedTelegramIds: new Set() } });
  });

  test("a missing token is refused, pointing to .env.example", () => {
    const result = loadConfig({});
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toMatch(/TELEGRAM_BOT_TOKEN[\s\S]*\.env\.example/);
  });

  test("missing database settings are refused, naming each one", () => {
    const result = loadConfig({ TELEGRAM_BOT_TOKEN: "123:fake-token" });
    for (const name of ["POSTGRES_HOST", "POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD"]) {
      expect(result.ok ? "" : result.error).toContain(name);
    }
  });

  test("a daily token cap is a positive whole number", () => {
    expect(loadConfig({ ...telegram, DAILY_TOKEN_CAP: "50000" })).toMatchObject({
      ok: true,
      value: { dailyTokenCap: 50_000 },
    });
    const result = loadConfig({ ...telegram, DAILY_TOKEN_CAP: "lots" });
    expect(result.ok ? "" : result.error).toContain("DAILY_TOKEN_CAP");
  });

  test("an id that isn't a number is refused", () => {
    const result = loadConfig({ TELEGRAM_BOT_TOKEN: "123:fake-token", ALLOWED_TELEGRAM_IDS: "me" });
    expect(result.ok ? "" : result.error).toContain("ALLOWED_TELEGRAM_IDS");
  });
});

describe("loadConfig: the language model", () => {
  test("empty model settings, as in .env.example, mean the stand-in model", () => {
    expect(
      loadConfig({ ...telegram, LLM_BASE_URL: "", LLM_MODEL: "", LLM_API_KEY: "" }),
    ).toMatchObject({
      ok: true,
      value: { llm: null },
    });
  });

  test("a local model needs no API key", () => {
    expect(
      loadConfig({
        ...telegram,
        LLM_BASE_URL: "http://localhost:11434/v1",
        LLM_MODEL: "some-model",
      }),
    ).toMatchObject({
      ok: true,
      value: { llm: { baseUrl: "http://localhost:11434/v1", model: "some-model" } },
    });
  });

  test("a hosted model gets its API key", () => {
    const result = loadConfig({
      ...telegram,
      LLM_BASE_URL: "https://llm.example/v1",
      LLM_MODEL: "some-model",
      LLM_API_KEY: "secret",
    });
    expect(result).toMatchObject({ ok: true, value: { llm: { apiKey: "secret" } } });
  });

  test("a model without a base URL, or the other way round, is refused", () => {
    const result = loadConfig({ ...telegram, LLM_MODEL: "some-model" });
    expect(result.ok ? "" : result.error).toMatch(/LLM_BASE_URL and LLM_MODEL/);
  });

  test("a base URL that isn't a URL is refused", () => {
    const result = loadConfig({ ...telegram, LLM_BASE_URL: "localhost", LLM_MODEL: "some-model" });
    expect(result.ok ? "" : result.error).toContain("LLM_BASE_URL");
  });
});

describe("loadDatabaseConfig, for programs that only need the database, such as pnpm seed", () => {
  test("reads the five settings, and nothing else is required", () => {
    expect(loadDatabaseConfig(database)).toEqual({ ok: true, value: settings });
  });

  test("an empty port, as `POSTGRES_PORT=` in .env, means 5432", () => {
    expect(loadDatabaseConfig({ ...database, POSTGRES_PORT: "" })).toMatchObject({
      ok: true,
      value: { port: 5432 },
    });
  });

  test("a port that isn't a number is refused", () => {
    const result = loadDatabaseConfig({ ...database, POSTGRES_PORT: "postgres" });
    expect(result.ok ? "" : result.error).toContain("POSTGRES_PORT");
  });
});
