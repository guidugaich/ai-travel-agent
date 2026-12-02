import type { UsageStore } from "@ai-travel-agent/agent";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { openTestDatabase } from "../testing/test-database.ts";
import { migrate } from "./migrate.ts";
import { postgresRepository } from "./postgres-repository.ts";
import { postgresUsage } from "./postgres-usage.ts";
import type { Sql } from "./sql.ts";

const you = "00000000-0000-4000-8000-000000000001";

let db: Sql;
let close: () => Promise<void>;
let usage: UsageStore;

beforeAll(async () => {
  ({ db, close } = await openTestDatabase());
  await migrate(db);
  usage = postgresUsage(db);
});

beforeEach(async () => {
  await db.exec("truncate users cascade");
  await postgresRepository(db).saveUser({ id: you });
});

afterAll(async () => {
  await close();
});

describe("token usage on Postgres", () => {
  test("a day's tokens add up", async () => {
    await usage.add(you, "2026-10-13", 1_000);
    await usage.add(you, "2026-10-13", 500);
    expect(await usage.tokensOn(you, "2026-10-13")).toBe(1_500);
  });

  test("a new day starts from zero, and earlier days are forgotten", async () => {
    await usage.add(you, "2026-10-13", 1_000);
    await usage.add(you, "2026-10-14", 200);
    expect(await usage.tokensOn(you, "2026-10-14")).toBe(200);
    expect(await usage.tokensOn(you, "2026-10-13")).toBe(0);
  });

  test("deleting a user deletes their usage", async () => {
    await usage.add(you, "2026-10-13", 1_000);
    await db.query("delete from users where id = $1", [you]);
    const { rows } = await db.query<{ count: number }>(
      "select count(*)::int as count from token_usage",
    );
    expect(rows[0]?.count).toBe(0);
  });
});
