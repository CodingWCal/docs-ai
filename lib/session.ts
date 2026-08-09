import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { config, isProd } from "./config";

export const SESSION_COOKIE = "docsai_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12h

export type SessionPayload = {
  ownerId: string;
  email: string;
};

const secret = () => new TextEncoder().encode(config.sessionSecret);

export async function createSession(payload: SessionPayload): Promise<string> {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.ownerId !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { ownerId: payload.ownerId, email: payload.email };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}