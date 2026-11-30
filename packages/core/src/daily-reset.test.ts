import { describe, expect, test } from "vitest";
import { dailyReset } from "./daily-reset.ts";
import { sharedLisbon } from "./testing/fixtures.ts";
import { setupDeps as setup, testUser as user } from "./testing/setup.ts";

describe("dailyReset", () => {
  test("example 12: the allowance resets at 00:00 UTC, said in your local time", async () => {
    const { deps } = await setup({ locations: [sharedLisbon] });
    expect(await dailyReset(user, deps)).toEqual({
      day: "2026-10-13",
      resetsAt: "01:00 Lisbon time",
      resetsIn: "14 h 48 min",
    });
  });

  test("with no known location, the reset is said in UTC", async () => {
    const { deps } = await setup({});
    expect(await dailyReset(user, deps)).toMatchObject({ resetsAt: "00:00 UTC" });
  });

  test("the day is UTC's, even when it's already tomorrow where you are", async () => {
    const { deps } = await setup({ now: "2026-10-13T23:30:00Z", locations: [sharedLisbon] });
    expect(await dailyReset(user, deps)).toEqual({
      day: "2026-10-13",
      resetsAt: "01:00 Lisbon time",
      resetsIn: "30 min",
    });
  });
});
