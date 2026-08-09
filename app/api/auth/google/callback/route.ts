import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { config } from "@/lib/config";
import { db, one } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_STATE_COOKIE = "docsai_oauth_state";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";

// JWKS fetched on demand and cached by jose (in-memory).
const certs = createRemoteJWKSet(new URL(CERTS_URL), {
  cacheMaxAge: 3600 * 1000,
});

interface GoogleIdToken {
  sub: string;
  email?: string;
  email_verified?: boolean;
}

async function exchangeCode(code: string, redirectUri: string): Promise<GoogleIdToken> {
  const tokenRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`token exchange failed: ${tokenRes.status}`);
  }
  const token = await tokenRes.json();
  const idToken = token.id_token as string | undefined;
  if (!idToken) throw new Error("no id_token in exchange response");

  const { payload } = await jwtVerify(idToken, certs, {
    issuer: "https://accounts.google.com",
    audience: config.googleClientId,
  });
  return payload as unknown as GoogleIdToken;
}

/** GET /api/auth/google/callback?code=…&state=… — finish the flow. */
export async function GET(req: NextRequest) {
  const stateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const stateParam = req.nextUrl.searchParams.get("state");
  const code = req.nextUrl.searchParams.get("code");
  const error = req.nextUrl.searchParams.get("error");

  if (!config.googleClientId || !config.googleClientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_config", req.url));
  }
  if (!stateCookie || stateCookie !== stateParam) {
    return NextResponse.redirect(new URL("/login?error=google_state", req.url));
  }
  if (error || !code) {
    return NextResponse.redirect(new URL("/login?error=google_denied", req.url));
  }

  try {
    const redirectUri = new URL("/api/auth/google/callback", req.url).toString();
    const identity = await exchangeCode(code, redirectUri);
    if (!identity.email || identity.email_verified !== true) {
      return NextResponse.redirect(new URL("/login?error=google_email", req.url));
    }

    const email = identity.email.toLowerCase();
    let owner = await one<{ id: string }>(
      "SELECT id FROM owners WHERE email = ?",
      [email],
    );
    if (!owner) {
      const id = randomBytes(16).toString("hex");
      await db().execute({
        sql: "INSERT INTO owners (id, email, password_hash, created_at) VALUES (?, ?, NULL, ?)",
        args: [id, email, Date.now()],
      });
      owner = { id };
    }

    await setSessionCookie(await createSession({ ownerId: owner.id, email }));
    const res = NextResponse.redirect(new URL("/app", req.url));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_failed", req.url));
  }
}