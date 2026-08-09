/**
 * DB bootstrap — applies schema.sql to the configured Turso instance.
 * Usage: node --env-file=.env.local scripts/db-bootstrap.mjs
 * Idempotent (schema.sql uses CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL;
const token = process.env.DATABASE_AUTH_TOKEN;

if (!url || !token) {
  console.error("DATABASE_URL / DATABASE_AUTH_TOKEN required (see .env.local)");
  process.exit(1);
}

const client = createClient({ url, authToken: token });
const sql = readFileSync(join(process.cwd(), "schema.sql"), "utf-8");

const statements = sql
  .split(/;\s*(?=--|CREATE|ALTER)/g)
  .map((s) => s.replace(/^--.*$/gm, "").trim())
  .filter((s) => /^(CREATE|ALTER|INSERT|DROP)\b/i.test(s));

for (const stmt of statements) {
  await client.execute(stmt);
}

const tables = await client.execute(
  "SELECT name FROM sqlite_master WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%' ORDER BY name",
);
for (const row of tables.rows) {
  console.log(`  ✓ ${row.name}`);
}
await client.close();
console.log("Schema applied — bootstrap complete.");