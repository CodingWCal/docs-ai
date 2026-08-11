import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession } from "@/lib/session";
import { db, all, one } from "@/lib/db";
import { answerFor, type SourceChunk } from "@/lib/retrieval";
import { corsHeaders, handleOptions } from "@/lib/cors";
import { emitEvent } from "@/lib/events";
import { rateLimit } from "@/lib/rate-limit";
import { config } from "@/lib/config";

const ASK_MINUTE_LIMIT = 30;
const ASK_MINUTE_WINDOW_MS = 60_000;

export const runtime = "nodejs";

export async function OPTIONS(req: NextRequest) {
  const res = handleOptions(req);
  if (!res) return new NextResponse(null, { status: 405 });
  return res;
}

export async function POST(req: NextRequest) {
  let body: { assistantId?: unknown; embed_key?: unknown; question?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400, headers: corsHeaders() });
  }
  const question = String(body.question ?? "").trim().slice(0, 500);
  if (!question) {
    return NextResponse.json({ error: "question required" }, { status: 400, headers: corsHeaders() });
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
      return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: corsHeaders() });
    }
    const assistantId = String(body.assistantId ?? "").trim();
    if (!assistantId) {
      return NextResponse.json(
        { error: "assistantId or embed_key required" },
        { status: 400, headers: corsHeaders() },
      );
    }
    assistant = await one<{ id: string }>(
      "SELECT id FROM assistants WHERE id = ? AND owner_id = ?",
      [assistantId, session.ownerId],
    );
    visitor = `owner:${session.ownerId}`;
  }
  if (!assistant) {
    return NextResponse.json({ error: "assistant not found" }, { status: 404, headers: corsHeaders() });
  }

  // Per-visitor protections: a 1-minute burst limit in memory, and the spec's
  // daily chat cap enforced against stored queries.
  const minute = rateLimit(visitor, ASK_MINUTE_LIMIT, ASK_MINUTE_WINDOW_MS);
  if (!minute.allowed) {
    return NextResponse.json(
      { error: "Too many questions — try again in a minute." },
      { status: 429, headers: corsHeaders() },
    );
  }
  const dayStart = Date.now() - 24 * 60 * 60 * 1000;
  const isDemo = embedKey === config.demoEmbedKey;
  const today = await one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM queries WHERE visitor = ? AND created_at >= ?",
    [visitor, dayStart],
  );
  if (!isDemo && Number(today?.n ?? 0) >= config.dailyChatCap) {
    return NextResponse.json(
      { error: `Daily question limit reached — come back tomorrow.` },
      { status: 429, headers: corsHeaders() },
    );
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

  void emitEvent({
    event_name: "assistant_queried",
    user_id: visitor,
    properties: { assistant_id: assistant.id, grounded: sources.length > 0 },
  });

  return NextResponse.json({ answer, sources }, { headers: corsHeaders() });
}