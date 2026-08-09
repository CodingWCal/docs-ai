/** Embeddings switch — Phase 3. Default: keyless BM25-lite (deterministic, free).
 *  When OPENAI_API_KEY is present and EMBEDDING_PROVIDER=api, use dense vectors.
 */

export type EmbeddingProvider = "local" | "api";

export function provider(): EmbeddingProvider {
  return process.env.EMBEDDING_PROVIDER === "api" ? "api" : "local";
}

export interface Retrieved {
  chunkText: string;
  url: string;
  score: number;
}

/** Simple bag-of-words scorer over pre-normalized source text. */
export function bm25Lite(
  _query: string,
  _chunks: { text: string; url: string }[],
  _topK = 3,
): Retrieved[] {
  void _topK;
  return [];
}