import { notFound } from "next/navigation";
import Link from "next/link";
import { one } from "@/lib/db";
import DemoPlayground from "@/components/demo-playground";

export const dynamic = "force-dynamic";

export default async function DemoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const assistant = await one<{ name: string; embed_key: string; site_url: string }>(
    "SELECT name, embed_key, site_url FROM assistants WHERE slug = ?",
    [slug],
  );
  if (!assistant) notFound();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-6 py-16">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl font-bold tracking-tight">
          Docs<span className="text-accent">AI</span>
        </span>
        <a
          href="/signup"
          className="rounded-full bg-accent px-5 py-2 font-medium text-white hover:opacity-90"
        >
          Get started
        </a>
      </header>

      <section className="flex flex-1 flex-col justify-center py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          Live demo — {assistant.name}
        </p>
        <h1 className="font-display max-w-2xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">
          This is exactly what your visitors would see.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          The bubble in the corner is the same widget we index and wire up for
          you. Ask it about pricing, hours, or anything on this site.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            href="/signup"
            className="rounded-full border border-border px-7 py-3.5 font-medium hover:bg-surface"
          >
            Put one of these on your site →
          </Link>
        </div>
        <p className="mt-16 text-xs text-muted">
          Indexed from {assistant.site_url}
        </p>
      </section>

      <DemoPlayground embedKey={assistant.embed_key} />

      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">
              Browse what it reads
            </h2>
            <p className="mt-1 text-sm text-muted">
              This is the site the widget was indexed from. Ask the bubble
              about anything you see here.
            </p>
          </div>
          {slug === "demo" && (
            <div className="flex flex-wrap gap-2">
              {[
                ["Menu", "/demo-site/menu"],
                ["Pricing", "/demo-site/pricing"],
                ["Hours", "/demo-site/hours"],
                ["FAQ", "/demo-site/faq"],
                ["Events", "/demo-site/events"],
                ["About", "/demo-site/about"],
                ["Contact", "/demo-site/contact"],
              ].map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-border px-4 py-1.5 text-sm hover:bg-surface"
                >
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
        <iframe
          src={assistant.site_url}
          title="Indexed site"
          className="mt-4 h-[560px] w-full rounded-xl border border-border bg-surface"
        />
      </section>

      <script src={`/api/widget/${assistant.embed_key}.js`} async />
    </main>
  );
}