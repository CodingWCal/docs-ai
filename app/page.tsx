import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-6 py-16">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl font-bold tracking-tight">
          Docs<span className="text-accent">AI</span>
        </span>
        <nav className="flex items-center gap-6 text-sm text-muted">
          <Link href="/d/demo" className="hover:text-ink">
            Live demo
          </Link>
          <a href="/login" className="hover:text-ink">
            Log in
          </a>
          <Link
            href="/signup"
            className="rounded-full bg-accent px-5 py-2 font-medium text-white hover:opacity-90"
          >
            Get started
          </Link>
        </nav>
      </header>

      <section className="flex flex-1 flex-col justify-center py-20">
        <p className="mb-5 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          AI customer service for local businesses
        </p>
        <h1 className="font-display max-w-3xl text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
          Put a knowledgeable copy of your business on every page of your
          website — in five minutes.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Paste your website, drop one script tag, and your visitors get
          accurate answers — hours, offers, bookings — grounded in your own
          content, with the source linked. No setup marathon. No enterprise
          price. Works with zero API keys.
        </p>
        <div className="mt-9 flex flex-wrap gap-4">
          <Link
            href="/signup"
            className="rounded-full bg-accent px-7 py-3.5 font-medium text-white hover:opacity-90"
          >
            Get started free
          </Link>
          <Link
            href="/d/demo"
            className="rounded-full border border-border px-7 py-3.5 font-medium hover:bg-surface"
          >
            See a live demo →
          </Link>
        </div>
        <div className="mt-20 grid max-w-3xl grid-cols-3 gap-4">
          {[
            ["1", "Paste your website URL"],
            ["2", "We index your pages"],
            ["3", "Copy one snippet to your site"],
          ].map(([n, t]) => (
            <div key={n} className="card p-5">
              <div className="font-display text-2xl font-bold text-accent">
                {n}
              </div>
              <p className="mt-2 text-sm">{t}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}