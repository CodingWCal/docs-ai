import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession } from "@/lib/session";
import { db, all } from "@/lib/db";
import { emitEvent } from "@/lib/events";

export const runtime = "nodejs";

export interface AssistantRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  site_url: string;
  status: string;
  embed_key: string;
  created_at: number;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const rows = await all<AssistantRow>(
    "SELECT * FROM assistants WHERE owner_id = ? ORDER BY created_at DESC",
    [session.ownerId],
  );
  return NextResponse.json({ assistants: rows });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { name?: unknown; site_url?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim().slice(0, 80);
  const siteUrl = String(body.site_url ?? "").trim().slice(0, 500);

  if (!name || !siteUrl) {
    return NextResponse.json({ error: "name and site_url required" }, { status: 400 });
  }
  let parsed: URL;
  try {
    parsed = new URL(siteUrl);
  } catch {
    return NextResponse.json({ error: "invalid site_url" }, { status: 400 });
  }
  if (!/^https?:$/.test(parsed.protocol)) {
    return NextResponse.json({ error: "site_url must be http(s)" }, { status: 400 });
  }

  const id = randomBytes(16).toString("hex");
  const slug = randomBytes(4).toString("hex"); // unique-enough for public demo links
  const embedKey = randomBytes(12).toString("hex");
  const createdAt = Date.now();

  await db().execute({
    sql: "INSERT INTO assistants (id, owner_id, name, slug, site_url, status, embed_key, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)",
    args: [id, session.ownerId, name, slug, parsed.href, embedKey, createdAt],
  });

  void emitEvent({
    event_name: "assistant_created",
    user_id: session.ownerId,
    properties: { assistant_id: id, site_path: parsed.pathname },
  });

  return NextResponse.json(
    {
      assistant: {
        id,
        name,
        slug,
        site_url: parsed.href,
        status: "pending",
        embed_key: embedKey,
      },
    },
    { status: 201 },
  );
}