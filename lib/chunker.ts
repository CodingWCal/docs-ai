/**
 * HTML → heading-aware text chunks (MVP engine).
 * Regex-based extraction is a conscious Phase-3 choice (see AGENTS.md);
 * chunking keeps sentence boundaries and carries section headings.
 */

const MAX_CHUNK_CHARS = 1200;

export interface Line {
  level: number; // 0 = body text, 1-6 = h1-h6
  text: string;
}

export interface HtmlChunk {
  index: number;
  text: string;
  url: string;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function lineFromBlock(html: string): string {
  const s = html
    .replace(/<(p|li|tr|div|section|article|header|footer|nav|ul|ol|dt|dd|blockquote|pre|td|th|summary|\/h[1-6]|\/summary|\/details|br)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  return s
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Heading-aware line extraction: h1-h6 become level>0 lines. */
export function htmlToLines(html: string): Line[] {
  const scrubbed = html
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<template[\s\S]*?<\/template>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const lines: Line[] = [];
  const headRe = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = headRe.exec(scrubbed))) {
    const before = scrubbed.slice(last, m.index);
    const text = lineFromBlock(before);
    if (text) lines.push({ level: 0, text });
    const heading = stripTags(m[2]).trim();
    if (heading) lines.push({ level: Number(m[1]), text: heading });
    last = m.index + m[0].length;
  }
  const rest = lineFromBlock(scrubbed.slice(last));
  if (rest) lines.push({ level: 0, text: rest });
  return lines;
}

/** Pack lines into MAX_CHUNK_CHARS chunks, prefixing section headings. */
export function chunkLines(lines: Line[], url: string): HtmlChunk[] {
  const chunks: HtmlChunk[] = [];
  const ctx: { heading: string } = { heading: "" };
  let buf = "";
  let index = 0;

  const flush = () => {
    if (!buf) return;
    const text = (ctx.heading && !buf.startsWith(ctx.heading) ? `${ctx.heading}\n\n${buf}` : buf).trim();
    if (text) chunks.push({ index: index++, text, url });
    buf = "";
  };

  for (const line of lines) {
    if (line.level > 0) {
      flush();
      ctx.heading = line.text;
      buf += line.text;
      continue;
    }
    if (buf && buf.length + line.text.length + 1 > MAX_CHUNK_CHARS) {
      flush();
    }
    buf += (buf ? "\n" : "") + line.text;
  }
  flush();
  return chunks;
}

export function chunkHtml(html: string, url: string): HtmlChunk[] {
  return chunkLines(htmlToLines(html), url);
}