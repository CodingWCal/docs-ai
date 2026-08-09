import Link from "next/link";

export default function Menu() {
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
          <Link href="/demo-site/pricing" className="hover:text-ink">
            Pricing
          </Link>
        </nav>
      </header>

      <section className="py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          Menu
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          What we serve
        </h1>

        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <div>
            <h2 className="font-display text-xl font-semibold">Coffee</h2>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Drip coffee</span><span>$3</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Flat white</span><span>$5</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Cortado</span><span>$5</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>House latte</span><span>$6</span>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold">Kitchen</h2>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Avocado toast</span><span>$9</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Berry scone</span><span>$4</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Vegan chocolate cake</span><span>$6</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] py-2">
                <span>Sourdough loaf (to go)</span><span>$8</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-10 max-w-xl text-sm text-muted">
          All pastries are baked in-house before seven in the morning. We
          compost every peel, and the flat white comes with oat milk at no
          extra charge.
        </p>
      </section>
    </main>
  );
}