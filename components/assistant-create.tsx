"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AssistantCreate() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/assistants", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, site_url: url }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong");
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <form className="card flex flex-col gap-3 p-5" onSubmit={onSubmit}>
      <h2 className="font-display text-xl font-semibold">New assistant</h2>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-muted">Business name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="e.g., Bluebird Café"
          className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-muted">Website URL</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
          type="url"
          placeholder="https://yourbusiness.com"
          className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm outline-none focus:border-accent"
        />
      </label>
      {error && (
        <p aria-live="polite" className="text-sm text-accent">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-fit rounded-full bg-accent px-6 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Creating…" : "Create assistant"}
      </button>
      <p className="text-xs text-muted">
        We&apos;ll crawl and index your pages automatically. Indexing finishes
        in about 30 seconds.
      </p>
    </form>
  );
}