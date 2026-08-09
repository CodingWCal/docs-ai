import Link from "next/link";

export default function Pricing() {
  const rows = [
    ["Espresso drinks", "from $5"],
    ["Pour over", "$7"],
    ["Pastry with any coffee", "add $3"],
    ["Takeaway bread", "from $8"],
    ["Sunday brunch board", "$18"],
  ] as const;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <header className="flex items-center justify-between border-b border-[var(--border)] pb-6">
        <span className="font-display text-2xl font-bold tracking-tight">
          <Link href="/demo-site">Cedar &amp; Sage</Link>
        </span>
        <nav className="flex gap-6 text-sm text-muted">
          <Link href="/demo-site" className="hover:text-ink">
            Home
          </Link>
          <Link href="/demo-site/menu" className="hover:text-ink">
            Menu
          </Link>
        </nav>
      </header>

      <section className="py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          Pricing
        </p>
        <h1 className="font-display max-w-xl text-4xl font-semibold tracking-tight">
          No surprises at the register, ever.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          We keep our prices simple and post them everywhere, because the
          answer to “how much?” should never be a guess.
        </p>

        <ul className="mt-10 max-w-xl">
          {rows.map(([label, price]) => (
            <li
              key={label}
              className="flex justify-between border-b border-[var(--border)] py-3 text-sm"
            >
              <span>{label}</span>
              <span className="font-mono">{price}</span>
            </li>
          ))}
        </ul>

        <p className="mt-8 max-w-xl text-sm text-muted">
          We accept cards and cash. Tipping a baker is allowed. For large
          orders please email us before noon one day ahead.
        </p>
      </section>
    </main>
  );
}