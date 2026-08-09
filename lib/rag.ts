export interface Answer {
  text: string;
  sourceUrl?: string;
  mode: "template" | "openai";
}

/**
 * RAG answer path — Phase 3.
 * template: best-match chunk + source link, zero-cost, keyless.
 * openai:   grounded composition when OPENAI_API_KEY is set (capped by config).
 */
export async function answerQuestion(
  _assistantId: string,
  _question: string,
): Promise<Answer> {
  void _assistantId;
  void _question;
  return {
    text: "",
    mode: "template" as const,
  };
}