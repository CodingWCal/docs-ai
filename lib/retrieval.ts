/**
 * Retrieval + extractive answering (MVP engine, PRD Phase 3).
 * BM25-lite over chunk text (tokenized); answer = sentences from the top
 * chunk that match question terms (exact or prefix, e.g. monthâ†’monthly).
 * No external LLM â€” mode "template" per schema; `words` column stores the
 * normalized text used at index time.
 */

export const FALLBACK_ANSWER =
  "I could not find a clear answer on the site yet - try asking the team directly.";

export interface SourceChunk {
  id: string;
  text: string;
  url: string;
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((t) => t.length > 1);
}

export function sentenceSplit(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface Scored {
  chunk: SourceChunk;
  score: number;
}

/** Prefix-aware term match: month matches monthly, charge matches charges. */
function termMatch(q: string, t: string): boolean {
  if (q === t) return true;
  if (q.length >= 3 && t.length >= 3) {
    return t.startsWith(q) || q.startsWith(t);
  }
  return false;
}

/** BM25-lite: idf-weighted term frequency, chunk-length normalization. */
export function rankChunks(query: string, chunks: SourceChunk[]): Scored[] {
  const q = tokenize(query);
  if (q.length === 0 || chunks.length === 0) return [];

  const docs = chunks.map((c) => tokenize(c.text));
  const df = new Map<string, number>();
  for (const toks of docs) {
    for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const avgLen = docs.reduce((a, d) => a + d.length, 0) / docs.length;
  const N = docs.length;

  const scored: Scored[] = chunks.map((chunk, i) => {
    const toks = docs[i];
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    const len = toks.length || 1;
    let score = 0;
    for (const t of q) {
      const d = df.get(t) ?? 0;
      const idf = Math.log((N - d + 0.5) / (d + 0.5) + 1);
      const k = tf.get(t) ?? 0;
      score += (idf * k * 2.2) / (k + 1.2 + 1.2 * (len / avgLen));
    }
    return { chunk, score };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/** Naive overlap ranking used when BM25 scores are all zero. */
function rankByOverlap(query: string, chunks: SourceChunk[]): Scored[] {
  const q = tokenize(query);
  const scored = chunks.map((chunk) => {
    const tokens = new Set(tokenize(chunk.text));
    const hits = q.filter((t) => [...tokens].some((tok) => termMatch(t, tok))).length;
    return { chunk, score: hits };
  });
  return scored.sort((a, b) => b.score - a.score);
}

function scoreSentence(q: string[], text: string): number {
  const tokens = tokenize(text);
  let hits = 0;
  for (const t of q) {
    if (tokens.some((tok) => termMatch(t, tok))) hits++;
  }
  return hits;
}

/** Don't answer a question by echoing the question back. */
function echoesQuestion(question: string, sentence: string): boolean {
  const a = question.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  const b = sentence.toLowerCase().replace(/[^a-z0-9 ]/g, "");
  return a.length > 8 && b.length > 8 && (b.includes(a) || a.includes(b));
}

/** FAQ-style bullet ("How much is…?") is a question, not an answer. */
function isFaqBullet(sentence: string): boolean {
  return /^[“"]\s*(how|what|where|when|why|do|does|can|could|is|are)\b/i.test(
    sentence.trim(),
  );
}

export function answerFor(question: string, chunks: SourceChunk[]): {
  answer: string;
  sources: { url: string; snippet: string }[];
} {
  const ranked = rankChunks(question, chunks);
  const top = ranked[0];
  let chosen: SourceChunk | null = null;
  const sources: { url: string; snippet: string }[] = [];

  if (top && top.score > 0) {
    sources.push(...ranked.slice(0, 3).map((r) => ({ url: r.chunk.url, snippet: r.chunk.text.slice(0, 160) })));
    // The top chunk may only contain FAQ bullets/questions (filtered below);
    // walk down the ranking until a chunk yields an actual answer.
    const q = tokenize(question);
    for (const rankedChunk of ranked) {
      if (rankedChunk.score <= 0) break;
      const sentences = sentenceSplit(rankedChunk.chunk.text);
      const parts = sentences.filter((s) => scoreSentence(q, s) > 0);
      if (parts.some((s) => !echoesQuestion(question, s) && !isFaqBullet(s))) {
        chosen = rankedChunk.chunk;
        break;
      }
    }
    if (!chosen) chosen = top.chunk;
  } else {
    const overlap = rankByOverlap(question, chunks);
    const best = overlap.find((o) => o.score > 0);
    if (best) {
      chosen = best.chunk;
      sources.push({ url: best.chunk.url, snippet: best.chunk.text.slice(0, 160) });
    }
  }

  if (!chosen) {
    return { answer: FALLBACK_ANSWER, sources: [] };
  }

  const q = tokenize(question);
  const sentences = sentenceSplit(chosen.text);
  const parts = sentences
    .filter((s) => scoreSentence(q, s) > 0)
    .filter((s) => !echoesQuestion(question, s))
    .filter((s) => !isFaqBullet(s))
    .slice(0, 3);
  if (parts.length === 0) {
    return { answer: FALLBACK_ANSWER, sources };
  }
  // Thin answers leave visitors 30%; finish the thought from context.
  let answered = parts.join(" ");
  for (const s of sentences) {
    if (answered.length >= 30 || answered.includes(s)) break;
    if (s.length > 12) answered += " " + s;
  }
  return { answer: answered.slice(0, 420), sources };
}