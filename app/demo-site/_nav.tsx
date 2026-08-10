import Link from "next/link";

export const NAV = [
  ["Menu", "/demo-site/menu"],
  ["Hours", "/demo-site/hours"],
  ["Events", "/demo-site/events"],
  ["Catering & Pricing", "/demo-site/pricing"],
  ["About", "/demo-site/about"],
  ["FAQ", "/demo-site/faq"],
  ["Contact", "/demo-site/contact"],
] as const;

export function DemoSiteNav() {
  return (
    <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
      {NAV.map(([label, href]) => (
        <Link key={href} href={href} className="hover:text-ink">
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function DemoSiteFooter() {
  return (
    <footer className="mt-auto border-t border-(--border) pt-6">
      <p className="text-xs text-muted">
        Cedar &amp; Sage · 12 Beacon Street, Boston MA · hello@bread.and.sage ·
        (617) 555-0142
      </p>
      <p className="mt-2 text-xs text-muted">
        Open daily from 7:00 AM. This is an example site run by DocsAI to demo
        an indexed widget on a real business page.
      </p>
    </footer>
  );
}

export function DemoSiteHeader({ title }: { title?: string }) {
  return (
    <header className="flex flex-col gap-4 border-b border-(--border) pb-6">
      <div className="flex items-center justify-between">
        <Link href="/demo-site" className="font-display text-2xl font-bold tracking-tight">
          Cedar <span className="text-accent">&amp;</span> Sage
        </Link>
        <span className="text-xs text-muted">Neighborhood café · Boston</span>
      </div>
      <DemoSiteNav />
      {title && (
        <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight">
          {title}
        </h1>
      )}
    </header>
  );
}