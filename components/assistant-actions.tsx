"use client";

import { useState } from "react";

export default function AssistantActions({
  assistantId,
  initialStatus,
}: {
  assistantId: string;
  initialStatus: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [askBusy, setAskBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  async function crawl() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/crawl", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assistantId }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Indexing failed");
      setBusy(false);
      return;
    }
    setStatus("ready");
    setBusy(false);
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setAskBusy(true);
    setAskError(null);
    setAnswer(null);
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assistantId, question }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setAskError(data.error ?? "Question failed");
      setAskBusy(false);
      return;
    }
    const data = await res.json();
    setAnswer(data.answer ?? "(no answer)");
    setAskBusy(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted">
          Status:{" "}
          {status === "ready"
            ? "ready — widget answering"
            : "pending — not indexed yet"}
        </p>
        <button
          type="button"
          onClick={crawl}
          disabled={busy}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Indexing…" : status === "ready" ? "Re-index site" : "Index site"}
        </button>
      </div>
      {error && (
        <p aria-live="polite" className="text-sm text-accent">
          {error}
        </p>
      )}

      <form onSubmit={ask} className="flex flex-col gap-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-muted">Test a question</span>
          <input
            type="text"
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. What does this app do?"
            className="rounded-xl border border-border bg-surface px-4 py-2.5 outline-none focus:border-accent"
          />
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={askBusy}
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {askBusy ? "Asking…" : "Ask"}
          </button>
          {answer && (
            <span aria-live="polite" className="text-sm text-ink">
              {answer}
            </span>
          )}
        </div>
        {askError && (
          <p aria-live="polite" className="text-sm text-accent">
            {askError}
          </p>
        )}
      </form>
    </div>
  );
}