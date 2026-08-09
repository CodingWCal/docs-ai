import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession } from "@/lib/session";
import { db, one } from "@/lib/db";
import { crawlSite } from "@/lib/crawler";
import { chunkHtml } from "@/lib/chunker";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { assistantId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const assistantId = String(body.assistantId ?? "").trim();
  if (!assistantId) {
    return NextResponse.json({ error: "assistantId required" }, { status: 400 });
  }

  const assistant = await one<{ id: string; site_url: string }>(
    "SELECT id, site_url FROM assistants WHERE id = ? AND owner_id = ?",
    [assistantId, session.ownerId],
  );
  if (!assistant) {
    return NextResponse.json({ error: "assistant not found" }, { status: 404 });
  }

  const pages = await crawlSite(assistant.site_url, { maxPages: 8, maxDepth: 1 });
  if (pages.length === 0) {
    await db().execute({
      sql: "UPDATE assistants SET status = 'failed' WHERE id = ?",
      args: [assistantId],
    });
    return NextResponse.json(
      { error: "crawled 0 pages - is the site reachable and serving html?" },
      { status: 502 },
    );
  }

  // Idempotent re-crawl: replace this assistant's index wholesale.
  await db().execute({
    sql: "DELETE FROM sources WHERE assistant_id = ?",
    args: [assistantId],
  });

  const now = Date.now();
  let total = 0;
  const stmt: { sql: string; args: (string | number)[] }[] = [];
  for (const page of pages) {
    for (const chunk of chunkHtml(page.html, page.url)) {
      stmt.push({
        sql: "INSERT INTO sources (id, assistant_id, chunk_index, text, url, words, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [
          randomBytes(16).toString("hex"),
          assistantId,
          chunk.index,
          chunk.text,
          chunk.url,
          chunk.text.toLowerCase(),
          now,
        ],
      });
      total++;
    }
  }
  // Batch sequentially — fine at MVP scale (pages ≤ 8, chunks ≤ a few hundred).
  for (const s of stmt) {
    await db().execute(s);
  }

  await db().execute({
    sql: "UPDATE assistants SET status = 'ready' WHERE id = ?",
    args: [assistantId],
  });

  return NextResponse.json({ pages: pages.length, chunks: total });
}