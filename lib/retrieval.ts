/**
 * Retrieval + extractive answering (MVP engine, PRD Phase 3).
 * BM25-lite over chunk text (tokenized); answer = sentence(s) from the top
 * chunk that match question terms (exact or prefix, e.g. month→monthly).
 * No external LLM — mode "template" per schema; `words` column stores the
 * normalized text used at index time.
 *
 * Ranking additions beyond plain BM25:
 * - question-list chunks (nav "What people ask" bullets) are penalized hard
 *   so they stop beating real answer chunks;
 * - exact consecutive query terms and expected weekdays add small bonuses;
 * - a chunk whose matched question is directly followed by a declarative
 *   answer gets a bonus (FAQ row structure).
 */

export const FALLBACK_ANSWER =
  "I could not find a clear answer on the site yet - try asking the team directly.";

export interface SourceChunk {
  id: string;
  text: string;
  url: string;
}

const WEEKDAYS = new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

/** Query words with no retrieval value; matching them inflates wrong rows. */
const STOPWORDS = new Set([
  "how", "what", "when", "where", "why", "which", "who",
  "do", "does", "did", "is", "are", "was", "were", "be", "been",
  "can", "could", "would", "should", "will",
  "a", "an", "the", "of", "for", "to", "in", "on", "at", "by", "with",
  "you", "your", "we", "our", "they", "their", "it", "its", "this", "that",
  "these", "those", "me", "my", "i", "or", "and", "not", "no", "so", "if", "as",
]);

export function queryTokens(query: string): string[] {
  return tokenize(query).filter((t) => !STOPWORDS.has(t));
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
  const q = queryTokens(query);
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

    const text = normalize(chunk.text);
    // Consecutive query terms together in the chunk are strong evidence.
    for (let j = 0; j < q.length - 1; j++) {
      if (text.includes(`${q[j]} ${q[j + 1]}`)) score += 1.25;
    }
    // A weekday named in the question should land on that day's row.
    for (const t of q) {
      if (WEEKDAYS.has(t) && text.includes(t)) score += 1.25;
    }

    const sentences = sentenceSplit(chunk.text);
    // Question-list chunks (FAQ nav bullets) must not beat answer chunks.
    if (sentences.length > 0) {
      const interrogatives = sentences.filter(
        (s) => isFaqBullet(s) || s.trim().endsWith("?"),
      ).length;
      const ratio = interrogatives / sentences.length;
      if (ratio > 0.6) score *= 0.3;
      else if (ratio > 0.4) score *= 0.55;
      // FAQ row structure: a matched question answered right after it.
      for (let j = 0; j < sentences.length - 1; j++) {
        const isQ = isFaqBullet(sentences[j]) || sentences[j].trim().endsWith("?");
        if (isQ && scoreSentence(q, sentences[j]) > 0 && scoreSentence(q, sentences[j + 1]) > 0) {
          score += 2.0;
          break;
        }
      }
    }

    return { chunk, score };
  });

  return scored.sort((a, b) => b.score - a.score);
}

/** Naive overlap ranking used when BM25 scores are all zero. Raw tokens
 * (including stopwords) are fine here — the chunk must merely relate to the
 * question, and the sentence pick still guards against echoes. */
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
  return /^(?:[“"]\s*)?(how|what|where|when|why|do|does|can|could|is|are)\b/i.test(
    sentence.trim(),
  );
}

/**
 * Index of the question row whose answer directly follows it: interrogative
 * with the most query hits (day-specific answers add a bonus), whose
 * follow-up is a declarative. -1 when no row matches the query well.
 */
function findQaRow(q: string[], question: string, sentences: string[]): number {
  const isQ = (s: string) => isFaqBullet(s) || s.trim().endsWith("?");
  let bestJ = -1;
  let bestScore = 0;
  for (let j = 0; j < sentences.length - 1; j++) {
    if (!isQ(sentences[j])) continue;
    const qHits = scoreSentence(q, sentences[j]);
    if (qHits <= 0) continue;
    const next = sentences[j + 1];
    if (isQ(next) || echoesQuestion(question, next)) continue;
    const nextHits = scoreSentence(q, next);
    const dayBonus =
      q.some((t) => WEEKDAYS.has(t)) && tokenize(next).some((t) => WEEKDAYS.has(t))
        ? 2
        : 0;
    const score = qHits + nextHits + dayBonus;
    if (score > bestScore) {
      bestScore = score;
      bestJ = j;
    }
  }
  return bestJ;
}

/**
 * Pick answer sentences from a chunk: the declarative that directly follows
 * a matched question row wins; otherwise the strongest standalone
 * declarative. Question-heavy chunks need multi-term evidence, so a stray
 * "you" from another row cannot beat the row that actually answers.
 */
function pickAnswerSentences(
  q: string[],
  question: string,
  text: string,
): string[] | null {
  const sentences = sentenceSplit(text);
  const isQ = (s: string) => isFaqBullet(s) || s.trim().endsWith("?");

  const row = findQaRow(q, question, sentences);
  if (row >= 0) return [sentences[row + 1]];

  // 2. No matched question row: use the first standalone declarative that
  // carries a real query term, in reading order. Stopwords were already
  // removed from the query, so a single genuine hit is trustworthy.
  const eligible = sentences
    .map((s, idx) => ({ s, idx, hits: scoreSentence(q, s) }))
    .filter((e) => e.hits > 0 && !echoesQuestion(question, e.s) && !isQ(e.s));
  if (eligible.length > 0) {
    return eligible.sort((a, b) => a.idx - b.idx).map((e) => e.s);
  }
  return null;
}

export function answerFor(question: string, chunks: SourceChunk[]): {
  answer: string;
  sources: { url: string; snippet: string }[];
} {
  const ranked = rankChunks(question, chunks);
  const q = queryTokens(question);
  let chosen: SourceChunk | null = null;
  const sources: { url: string; snippet: string }[] = [];
  const top = ranked[0];

  if (top && top.score > 0) {
    sources.push(
      ...ranked.slice(0, 3).map((r) => ({ url: r.chunk.url, snippet: r.chunk.text.slice(0, 160) })),
    );
    for (const rankedChunk of ranked) {
      if (rankedChunk.score <= 0) break;
      if (pickAnswerSentences(q, question, rankedChunk.chunk.text)) {
        chosen = rankedChunk.chunk;
        break;
      }
    }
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

  const parts = pickAnswerSentences(q, question, chosen.text);
  if (!parts) {
    // Last resort for vague questions ("How much is it?"): the top related
    // chunk's first plain declarative, in reading order.
    const sentences = sentenceSplit(chosen.text);
    const first = sentences.find(
      (s) => !echoesQuestion(question, s) && !isFaqBullet(s) && !s.trim().endsWith("?"),
    );
    if (!first) return { answer: FALLBACK_ANSWER, sources };
    const out = { answer: first.slice(0, 420), sources };
    return out;
  }

  // Thin answers leave visitors lost; finish the thought with the sentence
  // that follows the picked one (never jump ahead to unrelated rows).
  const sentences = sentenceSplit(chosen.text);
  let answered = parts[0];
  const row = findQaRow(q, question, sentences);
  const start = row >= 0 ? row + 1 : sentences.indexOf(parts[0]);
  if (start >= 0) {
    for (let k = start + 1; k < sentences.length && answered.length < 140; k++) {
      const s = sentences[k];
      if (s.length <= 2 || s.trim().endsWith("?") || isFaqBullet(s)) break;
      answered += " " + s;
    }
  }
  return { answer: answered.slice(0, 420), sources };
}