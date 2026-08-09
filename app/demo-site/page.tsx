import Link from "next/link";

const NAV = [
  ["Menu", "/demo-site/menu"],
  ["Pricing", "/demo-site/pricing"],
] as const;

export default function DemoSite() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <header className="flex items-center justify-between border-b border-[var(--border)] pb-6">
        <span className="font-display text-2xl font-bold tracking-tight">
          Cedar &amp; Sage
        </span>
        <nav className="flex gap-6 text-sm text-muted">
          {NAV.map(([label, href]) => (
            <Link key={href} href={href} className="hover:text-ink">
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="py-20">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          Neighborhood café · Boston
        </p>
        <h1 className="font-display max-w-2xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">
          Fresh bread, honest coffee, open every day from seven in the morning.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          We opened our doors in 2019 and have served the same neighborhood
          ever since. Ask the chat bubble on this page about our hours, prices,
          or what goes in the sourdough.
        </p>
        <p className="mt-6 text-sm text-muted">
          Find us at 12 Beacon Street and online at hello@bread.and.sage.
        </p>
      </section>

      <section className="border-t border-[var(--border)] py-12">
        <h2 className="font-display text-2xl font-semibold">What people ask</h2>
        <ul className="mt-6 flex flex-col gap-3 text-sm text-muted">
          <li>“How much is a flat white?”</li>
          <li>“What time do you open on Sundays?”</li>
          <li>“Do you have vegan pastries?”</li>
          <li>“Where are you located?”</li>
        </ul>
      </section>

      <p className="mt-auto pt-10 text-xs text-muted">
        This is an example site, run by DocsAI to demo what an indexed widget
        looks like on a real business page.
      </p>
    </main>
  );
}