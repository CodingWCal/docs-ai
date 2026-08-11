"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const GOOGLE_ERRORS: Record<string, string> = {
  google_state: "Sign-in expired. Please try again.",
  google_denied: "You closed the Google sign-in window.",
  google_email: "Your Google account email is not verified.",
  google_failed: "Google sign-in didn't complete. Please try again.",
  google_config: "Google sign-in isn't set up yet.",
};

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const code = new URLSearchParams(window.location.search).get("error");
    return code ? (GOOGLE_ERRORS[code] ?? "Something went wrong") : null;
  });
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong");
      setBusy(false);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <div className="card p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          DocsAI
        </p>
        <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight">
          Create your free account
        </h1>
        <p className="mt-2 text-sm text-muted">
          No card required. Widget value is proven before you pay.
        </p>
        <form className="mt-7 flex flex-col gap-4" onSubmit={onSubmit}>
          <a
            href="/api/auth/google"
            className="flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 py-3 font-medium hover:bg-(--surface)/70"
          >
            <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.2-.1-2.3-.4-3.5z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.7 39.7 16.3 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.7l6.2 5.2C36.9 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
            </svg>
            Continue with Google
          </a>
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-(--border)" />
            or with email
            <span className="h-px flex-1 bg-(--border)" />
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@yourbusiness.com"
              className="rounded-xl border border-border bg-surface px-4 py-2.5 outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-muted">Password (8+ characters)</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="rounded-xl border border-border bg-surface px-4 py-2.5 outline-none focus:border-accent"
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
            className="mt-2 rounded-full bg-accent px-6 py-3 font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
          Already have an account?{" "}
          <a href="/login" className="text-ink underline">
            Log in
          </a>
        </p>
      </div>
    </main>
  );
}