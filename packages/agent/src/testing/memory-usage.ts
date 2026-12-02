import type { UserId } from "@ai-travel-agent/core";
import type { UsageStore } from "../usage.ts";

/** Token counts per user and day in a Map, for tests. */
export function memoryUsage(): UsageStore {
  const byUser = new Map<UserId, { readonly day: string; readonly tokens: number }>();
  return {
    tokensOn: (userId, day) => {
      const entry = byUser.get(userId);
      return Promise.resolve(entry?.day === day ? entry.tokens : 0);
    },
    add: (userId, day, tokens) => {
      const entry = byUser.get(userId);
      byUser.set(userId, { day, tokens: (entry?.day === day ? entry.tokens : 0) + tokens });
      return Promise.resolve();
    },
  };
}
