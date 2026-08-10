import Link from "next/link";
import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

export default function ContactPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="Contact & directions" />
      <section className="py-10 flex flex-col gap-8 text-sm text-muted">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Find us</h2>
          <p className="mt-2">
            Cedar &amp; Sage<br />
            12 Beacon Street, Boston, MA 02108<br />
            Corner of Beacon and Bowdoin, two blocks from Government Center
            station (Green Line) and five minutes&apos; walk from Boston Common.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Contact</h2>
          <p className="mt-2">
            Email hello@bread.and.sage — for catering use “CATERING” in the
            subject, for private hire use “PRIVATE”. Phone (617) 555-0142,
            answered during café hours. We reply to email within one business
            day.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Getting here</h2>
          <p className="mt-2">
            Metered street parking on Beacon Street and the surrounding block
            (free on Sundays). Beacon Garage at 25 Beacon Street is a
            two-minute walk and costs $3/hour for the first two hours. A
            Bluebikes station sits at the corner of Beacon and Bowdoin, and
            Government Center station (Green Line) is the closest T stop.
          </p>
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Accessibility</h2>
          <p className="mt-2">
            Step-free entrance on the Bowdoin Street side, accessible
            bathroom, and an accessible table by the window — ask at the
            counter and we will have it ready.
          </p>
        </div>
        <p>
          Prefer to see how this whole site powers a Q&amp;A widget? Visit the{" "}
          <Link href="/d/demo" className="text-accent underline">
            DocsAI live demo
          </Link>
          .
        </p>
      </section>
      <DemoSiteFooter />
    </main>
  );
}