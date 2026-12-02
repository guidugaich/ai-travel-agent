import { describe, expect, test } from "vitest";
import { openDatabase } from "./database.ts";

describe("openDatabase", () => {
  test("when nothing answers at the address, the error says how to start the database", async () => {
    const nowhere = {
      host: "127.0.0.1",
      port: 1,
      database: "dev",
      user: "postgres",
      password: "dev",
    };
    await expect(openDatabase(nowhere)).rejects.toThrow(
      "Can't reach the database at 127.0.0.1:1. Start it with: docker compose up -d",
    );
  });
});
