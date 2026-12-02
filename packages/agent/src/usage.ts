import type { UserId } from "@ai-travel-agent/core";

/** Tokens used per user per UTC day, for the daily cap. Implemented by the app on Postgres, and by a fake in tests. */
export interface UsageStore {
  /** The user's tokens on that UTC day ("2026-10-13"), or 0. */
  tokensOn(userId: UserId, day: string): Promise<number>;
  /** Adds to that day's count, and forgets the user's earlier days. */
  add(userId: UserId, day: string, tokens: number): Promise<void>;
}
