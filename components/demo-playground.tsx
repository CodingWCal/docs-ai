"use client";

import { useState } from "react";

const SAMPLES = [
  "How much is a flat white?",
  "What time do you open on Sundays?",
  "Do you have vegan options?",
  "Can I book a table for a birthday?",
  "Do you offer catering?",
];

export default function DemoPlayground({
  embedKey,
}: {
  embedKey: string;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<{ url: string }[]>([]);
  const [raw, setRaw] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function askWidget(q: string) {
    window.dispatchEvent(
      new CustomEvent("docsai-ask", { detail: { question: q } }),
    );
  }

  async function askApi(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setAnswer(null);
    setSources([]);
    setRaw(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ embed_key: embedKey, question }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      setAnswer(data.answer ?? "(no answer)");
      setSources(data.sources ?? []);
      setRaw(JSON.stringify(data, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-16 grid gap-6 lg:grid-cols-2">
      <div className="card p-6">
        <h2 className="font-display text-xl font-semibold">
          Try it — right here
        </h2>
        <p className="mt-2 text-sm text-muted">
          These drive the real widget in the corner of this page.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {SAMPLES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askWidget(q)}
              className="rounded-full border border-border px-4 py-2 text-sm hover:bg-surface"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-display text-xl font-semibold">API playground</h2>
        <p className="mt-2 text-sm text-muted">
          The same call the widget makes — <code>POST /api/ask</code> — with the
          raw response.
        </p>
        <form onSubmit={askApi} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted">Question</span>
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask anything in the indexing…"
              className="rounded-xl border border-border bg-surface px-4 py-2.5 outline-none focus:border-accent"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="self-start rounded-full bg-accent px-6 py-2.5 font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Asking…" : "Send"}
          </button>
        </form>
        {error && (
          <p aria-live="polite" className="mt-3 text-sm text-accent">
            {error}
          </p>
        )}
        {answer && (
          <div className="mt-4">
            <p className="text-sm font-semibold">Answer</p>
            <p className="mt-1 text-sm">{answer}</p>
            {sources.length > 0 && (
              <p className="mt-2 text-xs text-muted">
                Sources:{" "}
                {sources.map((s, i) => (
                  <a
                    key={i}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mr-2 text-accent underline"
                  >
                    {new URL(s.url).hostname}
                  </a>
                ))}
              </p>
            )}
            {raw && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-muted">
                  Raw response
                </summary>
                <pre className="mt-2 max-h-64 overflow-auto rounded-xl bg-ink p-3 font-mono text-xs text-white">
                  {raw}
                </pre>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  );
}