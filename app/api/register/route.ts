import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { hashPassword, encodeHash, isStrongEnough } from "@/lib/auth";
import { db, all } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";
import { emitEvent } from "@/lib/events";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "invalid email" }, { status: 400 });
  }
  if (!isStrongEnough(password)) {
    return NextResponse.json(
      { error: "password must be at least 8 characters" },
      { status: 400 },
    );
  }

  const existing = await all(
    "SELECT id FROM owners WHERE email = ?",
    [email],
  );
  if (existing.length > 0) {
    return NextResponse.json({ error: "email already registered" }, { status: 409 });
  }

  const ownerId = randomUUID();
  const hash = encodeHash(hashPassword(password));
  await db().execute({
    sql: "INSERT INTO owners (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
    args: [ownerId, email, hash, Date.now()],
  });

  const token = await createSession({ ownerId, email });
  await setSessionCookie(token);

  void emitEvent({
    event_name: "session_heartbeat",
    user_id: ownerId,
    properties: { signup: true },
  });

  return NextResponse.json({ ok: true, ownerId });
}