/**
 * LUDWITT metrics snapshot — what the spec gate cares about, straight from
 * the queries table (same numbers the events stream feeds LUDWITT).
 * Usage: node --env-file=.env.local scripts/snapshot.mjs [--days 30]
 */
import { createClient } from "@libsql/client";

const days = Number(
  process.argv.find((a) => a.startsWith("--days="))?.split("=")[1] ?? 30,
);
const url = process.env.DATABASE_URL;
const token = process.env.DATABASE_AUTH_TOKEN;

if (!url || !token) {
  console.error("DATABASE_URL / DATABASE_AUTH_TOKEN required (see .env.local)");
  process.exit(1);
}

const client = createClient({ url, authToken: token });
const since = Date.now() - days * 86_400_000;

const totals = await client.execute(
  "SELECT COUNT(*) AS n, COUNT(DISTINCT visitor) AS visitors, SUM(CASE WHEN source_url IS NOT NULL THEN 1 ELSE 0 END) AS grounded, SUM(CASE WHEN source_url IS NULL THEN 1 ELSE 0 END) AS ungrounded FROM queries WHERE created_at >= ?",
  [since],
);
const row = totals.rows[0];
const n = Number(row.n ?? 0);
console.log(`Queries (last ${days}d): ${n}`);
console.log(`Unique visitors: ${row.visitors ?? 0}`);
if (n > 0) {
  console.log(`Grounded answers: ${Math.round((Number(row.grounded ?? 0) / n) * 100)}%`);
}

const byAssistant = await client.execute(
  "SELECT a.name, COUNT(q.id) AS n FROM queries q JOIN assistants a ON a.id = q.assistant_id WHERE q.created_at >= ? GROUP BY a.id ORDER BY n DESC LIMIT 10",
  [since],
);
console.log("\nBy assistant:");
for (const r of byAssistant.rows) {
  console.log(`  ${r.name}: ${r.n}`);
}

const byDay = await client.execute(
  "SELECT date(created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n, COUNT(DISTINCT visitor) AS visitors FROM queries WHERE created_at >= ? GROUP BY day ORDER BY day",
  [since],
);
console.log("\nBy day:");
for (const r of byDay.rows) {
  console.log(`  ${r.day}: ${r.n} queries, ${r.visitors} visitors`);
}

const perAssistant = await client.execute(
  "SELECT a.name, COUNT(DISTINCT q.visitor) AS visitors, COUNT(q.id) AS queries FROM queries q JOIN assistants a ON a.id = q.assistant_id WHERE q.created_at >= ? GROUP BY a.id ORDER BY visitors DESC LIMIT 5",
  [since],
);
console.log("\nVisitors per assistant:");
for (const r of perAssistant.rows) {
  console.log(`  ${r.name}: ${r.visitors} visitors, ${r.queries} queries`);
}

await client.close();
