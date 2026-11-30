import type { UsageStore } from "@ai-travel-agent/agent";
import type { Sql } from "./sql.ts";

/** The agent's UsageStore port, on Postgres: one row per user, for the current UTC day. */
export function postgresUsage(db: Sql): UsageStore {
  return {
    async tokensOn(userId, day) {
      const { rows } = await db.query<{ tokens: number }>(
        "select tokens from token_usage where user_id = $1 and day = $2",
        [userId, day],
      );
      return rows[0]?.tokens ?? 0;
    },

    async add(userId, day, tokens) {
      await db.transaction(async (tx) => {
        await tx.query(
          `insert into token_usage (user_id, day, tokens) values ($1, $2, $3)
           on conflict (user_id, day) do update set tokens = token_usage.tokens + excluded.tokens`,
          [userId, day, tokens],
        );
        await tx.query("delete from token_usage where user_id = $1 and day < $2", [userId, day]);
      });
    },
  };
}
