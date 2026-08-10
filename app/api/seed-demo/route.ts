import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { db, one } from "@/lib/db";
import { crawlSite } from "@/lib/crawler";
import { chunkHtml } from "@/lib/chunker";

export const runtime = "nodejs";

const DEMO_EMAIL = "demo@docsai.local";
const DEMO_SLUG = "demo";

/**
 * POST /api/seed-demo  (admin tool, guarded by SEED_TOKEN)
 * Creates (idempotently) the public demo assistant and crawls its site,
 * so /d/demo and the landing page live demo work.
 */
export async function POST(req: NextRequest) {
  const seedToken = process.env.SEED_TOKEN ?? "";
  if (!seedToken || req.headers.get("x-seed-token") !== seedToken) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: { site_url?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* body optional */
  }
  const siteUrl =
    typeof body.site_url === "string" && body.site_url.trim()
      ? body.site_url.trim()
      : "https://docsai-hult.vercel.app";
  let parsed: URL;
  try {
    parsed = new URL(siteUrl);
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("protocol");
  } catch {
    return NextResponse.json({ error: "invalid site_url" }, { status: 400 });
  }
  const crawlTarget = parsed.href.endsWith("/") ? parsed.href.slice(0, -1) : parsed.href;

  // Owner
  let owner = await one<{ id: string }>(
    "SELECT id FROM owners WHERE email = ?",
    [DEMO_EMAIL],
  );
  if (!owner) {
    const ownerId = randomBytes(16).toString("hex");
    await db().execute({
      sql: "INSERT INTO owners (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
      args: [ownerId, DEMO_EMAIL, "seeded:no-login", Date.now()],
    });
    owner = { id: ownerId };
  }

  // Assistant (fixed slug so /d/demo is stable; id-driven embed key)
  let assistant = await one<{ id: string; embed_key: string }>(
    "SELECT id, embed_key FROM assistants WHERE slug = ?",
    [DEMO_SLUG],
  );
  if (!assistant) {
    const id = randomBytes(16).toString("hex");
    const embedKey = randomBytes(12).toString("hex");
    await db().execute({
      sql: "INSERT INTO assistants (id, owner_id, name, slug, site_url, status, embed_key, created_at) VALUES (?, ?, 'DocsAI Demo', ?, ?, 'pending', ?, ?)",
      args: [id, owner.id, DEMO_SLUG, crawlTarget, embedKey, Date.now()],
    });
    assistant = { id, embed_key: embedKey };
  }

  // Crawl (idempotent re-index)
  const pages = await crawlSite(crawlTarget, { maxPages: 8, maxDepth: 1 });
  if (pages.length === 0) {
    return NextResponse.json({ error: "crawl found no pages" }, { status: 502 });
  }
  await db().execute({
    sql: "DELETE FROM sources WHERE assistant_id = ?",
    args: [assistant.id],
  });
  let chunks = 0;
  for (const page of pages) {
    for (const chunk of chunkHtml(page.html, page.url)) {
      await db().execute({
        sql: "INSERT INTO sources (id, assistant_id, chunk_index, text, url, words, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [
          randomBytes(16).toString("hex"),
          assistant.id,
          chunk.index,
          chunk.text,
          chunk.url,
          chunk.text.toLowerCase(),
          Date.now(),
        ],
      });
      chunks++;
    }
  }
  await db().execute({
    sql: "UPDATE assistants SET status = 'ready', name = 'DocsAI Demo', site_url = ? WHERE id = ?",
    args: [crawlTarget, assistant.id],
  });

  return NextResponse.json({
    demo_url: `/d/${DEMO_SLUG}`,
    pages: pages.length,
    chunks,
  });
}