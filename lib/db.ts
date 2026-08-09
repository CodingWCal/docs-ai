import { createClient, type Client, type InArgs } from "@libsql/client";
import { config } from "./config";

let _db: Client | null = null;

export function db(): Client {
  if (!_db) {
    _db = createClient({ url: config.dbUrl, authToken: config.dbToken });
  }
  return _db;
}

type SqlArgs = InArgs | Record<string, string | number | bigint | boolean | null>;

/** Run a statement; returns rows as plain objects. */
export async function all<T = Record<string, unknown>>(
  sql: string,
  args: SqlArgs = [],
): Promise<T[]> {
  const rs = await db().execute({ sql, args });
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
  await rebuildOwnersIfNeeded();
}

/**
 * Migration 2026-08: owners.password_hash became nullable for Google-only
 * accounts. SQLite can't drop NOT NULL, so rebuild the table when the old
 * shape is detected (data preserved).
 */
async function rebuildOwnersIfNeeded(): Promise<void> {
  const cols = await all<{ name: string; notnull: number }>(
    "PRAGMA table_info(owners)",
  );
  const hashCol = cols.find((c) => c.name === "password_hash");
  if (!hashCol || hashCol.notnull !== 1) return; // already nullable (or no table)

  try {
    await db().execute("ALTER TABLE owners RENAME TO owners_old");
  } catch {
    // someone else rebuilt meanwhile
    await db().execute("DROP TABLE IF EXISTS owners_old");
    return;
  }
  await db().execute(`
    CREATE TABLE owners (
      id            TEXT PRIMARY KEY,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      created_at    INTEGER NOT NULL
    )
  `);
  await db().execute(
    "INSERT INTO owners (id, email, password_hash, created_at) SELECT id, email, password_hash, created_at FROM owners_old",
  );
  await db().execute("DROP TABLE owners_old");
  await db().execute(
    "CREATE INDEX IF NOT EXISTS idx_owners_email ON owners(email)",
  );
}