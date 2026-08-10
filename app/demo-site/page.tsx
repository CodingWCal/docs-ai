import { DemoSiteHeader, DemoSiteFooter } from "./_nav";

export default function DemoSite() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader />

      <section className="py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-accent">
          Neighborhood café · Boston
        </p>
        <h2 className="font-display max-w-2xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">
          Fresh bread, honest coffee, open every day from seven in the morning.
        </h2>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Cedar &amp; Sage opened its doors in April 2019 on the corner of
          Beacon and Bowdoin. We bake sourdough every night from stone-milled
          flour, pull espresso from a single-origin Ethiopian roast, and keep
          the same welcome for regulars, students, and first-timers. Ask the
          chat bubble on this page about our hours, prices, allergies, events,
          or anything else on this site.
        </p>
        <p className="mt-6 text-sm text-muted">
          We are located at 12 Beacon Street, Boston, MA 02108, two blocks from
          Government Center station on the Green Line. Questions by email to
          hello@bread.and.sage or by phone at (617) 555-0142 (open during café
          hours). 
        </p>
        <p className="mt-4 text-sm text-muted">
          The café opens at 7:00 AM every single day. We close at 7:00 PM
          Monday through Thursday, 9:00 PM on Friday and Saturday, and 6:00 PM
          on Sunday. The kitchen stops taking hot food orders thirty minutes
          before closing.
        </p>
      </section>

      <section className="border-t border-(--border) py-12">
        <h2 className="font-display text-2xl font-semibold">What people ask</h2>
        <p className="mt-2 text-sm text-muted">
          Try any of these in the widget — or open the playground below on the
          DocsAI demo page.
        </p>
        <ul className="mt-6 flex flex-col gap-3 text-sm text-muted">
          <li>“How much is a flat white?”</li>
          <li>“What time do you open on Sundays?”</li>
          <li>“Do you have vegan pastries?”</li>
          <li>“Where are you located?”</li>
          <li>“Are dogs allowed?”</li>
          <li>“How does the loyalty card work?”</li>
        </ul>
      </section>

      <section className="border-t border-(--border) py-12">
        <h2 className="font-display text-2xl font-semibold">In short</h2>
        <ul className="mt-6 flex flex-col gap-3 text-sm text-muted">
          <li>Open daily from 7:00 AM; closing varies 6:00–9:00 PM.</li>
          <li>Flat white is $5.00; filter coffee is $3.00; latte is $4.75.</li>
          <li>Sourdough is baked in-house with a 72-hour fermentation.</li>
          <li>Vegan options include the chocolate cake and hummus toast.</li>
          <li>Free WiFi — network “CedarSage”, password “mostly-bread”.</li>
          <li>Every Tuesday is open mic from 7:00 to 9:00 PM.</li>
        </ul>
      </section>

      <DemoSiteFooter />
    </main>
  );
}