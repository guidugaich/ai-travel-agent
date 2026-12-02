import { Pool } from "pg";
import { migrate } from "./migrate.ts";
import { pgSql } from "./pg-sql.ts";
import type { Sql } from "./sql.ts";

/** Where the database is and how to log in, as the pg driver takes them. */
export interface DatabaseSettings {
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly user: string;
  readonly password: string;
}

export interface Database {
  readonly db: Sql;
  /** Closes every connection, so the program can exit. */
  readonly close: () => Promise<void>;
  /** The migrations this opening applied, oldest first; empty when the tables were up to date. */
  readonly migrated: readonly string[];
}

/** Connects to the Postgres server and brings its tables up to date. */
export async function openDatabase(settings: DatabaseSettings): Promise<Database> {
  const pool = new Pool({ ...settings });
  const db = pgSql(pool);
  let migrated: string[];
  try {
    migrated = await migrate(db);
  } catch (error) {
    await pool.end();
    if (error instanceof Error && "code" in error && error.code === "ECONNREFUSED") {
      throw new Error(
        `Can't reach the database at ${settings.host}:${String(settings.port)}. Start it with: docker compose up -d`,
        { cause: error },
      );
    }
    throw error;
  }
  return { db, close: () => pool.end(), migrated };
}
