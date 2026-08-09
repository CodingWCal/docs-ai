/**
 * CORS for the public widget surface. The embed script and /api/ask are
 * intentionally open to any visitor origin (that is the product: chat
 * widgets on customer sites). Dashboard-only routes stay same-origin.
 */
import { NextResponse, type NextRequest } from "next/server";

export function corsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
  };
}

export function handleOptions(req: NextRequest): NextResponse | null {
  if (req.method !== "OPTIONS") return null;
  const res = new NextResponse(null, { status: 204, headers: corsHeaders() });
  res.headers.set("access-control-allow-origin", "*");
  return res;
}