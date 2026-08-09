import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { all, one } from "@/lib/db";

export const runtime = "nodejs";

interface QueryRow {
  question: string;
  answer: string | null;
  created_at: number;
}

type LogRow = QueryRow;

/** GET /api/activity?assistant_id= — owner-scoped usage stats + recent log. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const assistantId = req.nextUrl.searchParams.get("assistant_id") ?? "";
  if (!assistantId) {
    return NextResponse.json({ error: "assistant_id required" }, { status: 400 });
  }

  const owned = await one<{ id: string }>(
    "SELECT id FROM assistants WHERE id = ? AND owner_id = ?",
    [assistantId, session.ownerId],
  );
  if (!owned) {
    return NextResponse.json({ error: "assistant not found" }, { status: 404 });
  }

  const [total, answered, unique, recent] = await Promise.all([
    all<{ n: number }>(
      "SELECT COUNT(*) AS n FROM queries WHERE assistant_id = ?",
      [assistantId],
    ),
    all<{ n: number }>(
      "SELECT COUNT(*) AS n FROM queries WHERE assistant_id = ? AND answer IS NOT NULL",
      [assistantId],
    ),
    all<{ n: number }>(
      "SELECT COUNT(DISTINCT visitor) AS n FROM queries WHERE assistant_id = ?",
      [assistantId],
    ),
    all<LogRow>(
      "SELECT question, answer, created_at FROM queries WHERE assistant_id = ? ORDER BY created_at DESC LIMIT 10",
      [assistantId],
    ),
  ]);

  return NextResponse.json({
    total: total[0]?.n ?? 0,
    answered: answered[0]?.n ?? 0,
    unique: unique[0]?.n ?? 0,
    recent: recent,
  });
}