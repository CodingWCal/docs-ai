import { createClient, type Client, type InArgs } from "@libsql/client";
import { config } from "./config";

let _db: Client | null = null;

export function db(): Client {
  if (!_db) {
    _db = createClient({ url: config.dbUrl, authToken: config.dbToken });
  }
  return _db;
}

type SqlArgs = Record<string, string | number | bigint | boolean | null>;

/** Run a statement; returns rows as plain objects. */
export async function all<T = Record<string, unknown>>(
  sql: string,
  args: SqlArgs = {},
): Promise<T[]> {
  const rs = await db().execute({ sql, args: args as InArgs });
  return rs.rows as T[];
}

export async function one<T = Record<string, unknown>>(
  sql: string,
  args: SqlArgs = {},
): Promise<T | undefined> {
  const rows = await all<T>(sql, args);
  return rows[0];
}

/** Idempotent schema application (bootstrap; prod uses the migration script). */
export async function migrate(): Promise<void> {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const sql = fs.readFileSync(
    path.join(process.cwd(), "schema.sql"),
    "utf-8",
  );
  const statements = sql
    .split(/;\s*(?=--|CREATE|ALTER)/g)
    .filter((s) => s.trim().length > 0);
  for (const stmt of statements) {
    await db().execute(stmt);
  }
}