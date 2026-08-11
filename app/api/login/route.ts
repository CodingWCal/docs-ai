import { NextResponse } from "next/server";
import { decodeHash, verifyPassword } from "@/lib/auth";
import { all } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";
import { emitEvent } from "@/lib/events";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  const owner = await all<{ id: string; email: string; password_hash: string | null }>(
    "SELECT id, email, password_hash FROM owners WHERE email = ?",
    [email],
  );
  const record = owner[0];

  let passwordOk = false;
  if (record && record.password_hash) {
    try {
      passwordOk = verifyPassword(password, decodeHash(record.password_hash));
    } catch {
      passwordOk = false;
    }
  }

  if (!record || !passwordOk) {
    return NextResponse.json({ error: "invalid credentials" }, { status: 401 });
  }

  const token = await createSession({ ownerId: record.id, email: record.email });
  await setSessionCookie(token);

  void emitEvent({
    event_name: "session_heartbeat",
    user_id: record.id,
  });

  return NextResponse.json({ ok: true, ownerId: record.id });
}