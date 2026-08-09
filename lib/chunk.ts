/** Chunker — Phase 3 implementation. Stub signature in place so Phase 2 compiles. */

export interface Chunk {
  text: string;
  url: string;
  index: number;
}

/** Split normalized text into ~700-char chunks with overlap. */
export function splitIntoChunks(
  _text: string,
  _url: string,
  _size = 700,
  _overlap = 80,
): Chunk[] {
  void _size;
  void _overlap;
  return [];
}

/** Normalize raw HTML text: strip scripts/styles/tags, collapse whitespace. */
export function htmlToText(_html: string): string {
  void _html;
  return "";
}