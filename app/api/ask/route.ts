import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession } from "@/lib/session";
import { db, all, one } from "@/lib/db";
import { answerFor, type SourceChunk } from "@/lib/retrieval";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { assistantId?: unknown; embed_key?: unknown; question?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const question = String(body.question ?? "").trim().slice(0, 500);
  if (!question) {
    return NextResponse.json({ error: "question required" }, { status: 400 });
  }
  const embedKey = String(body.embed_key ?? "").trim();

  // Public widget path (embed_key) or owner-session dashboard path.
  let assistant: { id: string } | undefined;
  let visitor: string;
  if (embedKey) {
    assistant = await one<{ id: string }>(
      "SELECT id FROM assistants WHERE embed_key = ?",
      [embedKey],
    );
    visitor = `embed:${embedKey}`;
  } else {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const assistantId = String(body.assistantId ?? "").trim();
    if (!assistantId) {
      return NextResponse.json(
        { error: "assistantId or embed_key required" },
        { status: 400 },
      );
    }
    assistant = await one<{ id: string }>(
      "SELECT id FROM assistants WHERE id = ? AND owner_id = ?",
      [assistantId, session.ownerId],
    );
    visitor = `owner:${session.ownerId}`;
  }
  if (!assistant) {
    return NextResponse.json({ error: "assistant not found" }, { status: 404 });
  }

  const chunks = await all<SourceChunk>(
    "SELECT id, text, url FROM sources WHERE assistant_id = ? ORDER BY chunk_index LIMIT 250",
    [assistant.id],
  );

  const { answer, sources } = answerFor(question, chunks);

  await db().execute({
    sql: "INSERT INTO queries (id, assistant_id, visitor, question, answer, source_url, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, 'template', ?)",
    args: [
      randomBytes(16).toString("hex"),
      assistant.id,
      visitor,
      question,
      answer,
      sources[0]?.url ?? null,
      Date.now(),
    ],
  });

  return NextResponse.json({ answer, sources });
}