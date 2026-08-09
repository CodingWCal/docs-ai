/**
 * Minimal same-origin crawler (MVP engine).
 * Regex-based HTML handling is deliberate at this stage; swap for a real
 * parser (e.g. parse5) when richer extraction is needed.
 */

const USER_AGENT = "DocsAI-crawler/0.1 (+https://docsai-hult.vercel.app)";
const FETCH_TIMEOUT_MS = 10_000;

export interface CrawledPage {
  url: string;
  html: string;
}

export interface CrawlOptions {
  maxPages?: number;
  maxDepth?: number;
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export function linksFromHtml(html: string, baseUrl: string): string[] {
  const abs: string[] = [];
  for (const m of html.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)) {
    const raw = m[1].trim();
    if (!raw || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) continue;
    try {
      const u = new URL(raw, baseUrl);
      u.hash = "";
      abs.push(u.toString());
    } catch {
      /* skip malformed */
    }
  }
  return abs;
}

export async function crawlSite(
  siteUrl: string,
  opts: CrawlOptions = {},
): Promise<CrawledPage[]> {
  const { maxPages = 8, maxDepth = 1 } = opts;
  const start = new URL(siteUrl);
  const startUrl = start.pathname === "/" ? `${start.origin}/` : start.href;
  const pages: CrawledPage[] = [];
  const seen = new Set<string>();
  const queue: { url: string; depth: number }[] = [{ url: startUrl, depth: 0 }];

  while (queue.length > 0 && pages.length < maxPages) {
    const { url, depth } = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);

    const html = await fetchHtml(url);
    if (html === null) continue;
    pages.push({ url, html });

    if (depth >= maxDepth) continue;
    for (const link of linksFromHtml(html, url)) {
      if (pages.length >= maxPages) break;
      let u: URL;
      try {
        u = new URL(link);
      } catch {
        continue;
      }
      if (u.origin !== start.origin) continue;
      const clean = u.toString();
      if (!seen.has(clean)) queue.push({ url: clean, depth: depth + 1 });
    }
  }

  return pages;
}