/**
 * Env config — single import-time read, descriptive errors.
 */
function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback ?? "";
  if (!v) {
    throw new Error(
      `Missing environment variable "${name}". See .env.local.example.`,
    );
  }
  return v;
}

/**
 * Windows tooling has historically injected trailing newlines into Vercel env
 * values via stdin pipes ("\r\n" literals or real CRLF), which corrupt
 * credentials at the byte level. Normalize against that class of bug.
 */
function clean(v: string | undefined): string {
  return (v ?? "")
    .replace(/\\r\\n?$/, "")
    .replace(/\\n$/, "")
    .replace(/\r?\n$/, "")
    .trim();
}

export const config = {
  dbUrl: required("DATABASE_URL"),
  dbToken: required("DATABASE_AUTH_TOKEN"),
  sessionSecret: required("SESSION_SECRET"),
  ludwittUrl: (process.env.LUDWITT_API_URL ?? "https://ludwitt-api.vercel.app/v1").replace(/\/$/, ""),
  ludwittKey: required("LUDWITT_API_KEY"),
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  retentionDays: Number(process.env.DATABASE_RETENTION_DAYS ?? 30),
  dailyChatCap: Number(process.env.CUSTOMER_CHAT_DAILY_CAP ?? 20),
  // The official storefront demo is DocsAI's own showcase, not a paying
  // customer — the daily cap must never throttle the public /d/demo widget.
  demoEmbedKey: (process.env.DEMO_EMBED_KEY ?? "08538cb3b2f0ee3d26a14052").trim(),
  maxAnswerTokens: Number(process.env.MAX_ANSWER_TOKENS ?? 400),
  openaiKey: (process.env.OPENAI_API_KEY ?? "").trim(),
  googleClientId: clean(process.env.GOOGLE_CLIENT_ID),
  googleClientSecret: clean(process.env.GOOGLE_CLIENT_SECRET),
};

export const isProd = process.env.NODE_ENV === "production";