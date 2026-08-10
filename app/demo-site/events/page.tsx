import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

export default function EventsPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="Events" />
      <section className="py-10 flex flex-col gap-8 text-sm text-muted">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Open mic, every Tuesday, 7:00 to 9:00 PM
          </h2>
          <p className="mt-2">
            The sign-up sheet goes out at 6:30 PM. Slots are ten minutes each
            and usually fill by 7:15. Free entry, all ages, no purchase
            required, though the flat whites help. The café stays open late
            until 9:00 PM on open mic nights.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Trivia, every Thursday at 8:00 PM
          </h2>
          <p className="mt-2">
            Four rounds, six people per team max. The $5 per team entry goes
            to the Beacon Hill community gardens. Winners take home a whole
            vegan chocolate cake and bragging rights until next Thursday.
            The café stays open until 9:00 PM.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Kids story time, every Saturday at 10:00 AM
          </h2>
          <p className="mt-2">
            Thirty minutes of picture books in the back room. Free and open
            to all ages. Kid hot chocolate is $3.00 and the banana bread is
            always fresh by then.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Free Loaf Friday, first Friday of every month
          </h2>
          <p className="mt-2">
            One sourdough loaf free with any purchase of $10 or more, while
            the morning batch lasts. That is usually about ten loaves, so
            come early.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Private hire, Monday evenings
          </h2>
          <p className="mt-2">
            The whole café for your event: $350 per hour, two-hour minimum,
            up to forty guests, and that includes a barista and our standard
            menu. Book at least ten days ahead via hello@bread.and.sage with
            “PRIVATE” in the subject. If you want a birthday cake too, the
            hosted cake is $48 and serves twelve.
          </p>
        </div>
      </section>
      <DemoSiteFooter />
    </main>
  );
}