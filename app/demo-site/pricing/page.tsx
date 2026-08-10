import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

const CATERING = [
  ["Pastry box", "$42.00", "A dozen assorted: croissants, almond croissants, and morning buns. Feeds a meeting room."],
  ["Sandwich platter", "$65.00", "Eight grilled cheese halves and eight breakfast sandwich halves, served warm, serves 8–10."],
  ["Coffee urn", "$35.00", "Brewed filter coffee for about fifteen cups, brought to your door."],
  ["Vegan chocolate cake", "$48.00", "Whole cake, serves 12. Dairy and egg free."],
  ["Sourdough bundle", "$38.00", "Four whole loaves, bagged same morning with a note on when to toast them."],
] as const;

export default function PricingPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="Catering, loyalty & gift cards" />
      <section className="py-10">
        <h2 className="font-display text-2xl font-semibold">Catering</h2>
        <p className="mt-2 text-sm text-muted">
          We deliver within 2 miles of 12 Beacon Street for free, and further
          for $15. Ordering requires at least 48 hours notice and a $75
          minimum. Email hello@bread.and.sage with “CATERING” in the subject or
          call (617) 555-0142 before 5:00 PM on weekdays. We can usually
          accommodate next-day orders for pastry boxes if we hear from you
          before noon.
        </p>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {CATERING.map(([name, price, note]) => (
              <tr key={name} className="border-b border-(--border)">
                <td className="py-3 pr-4 align-top font-medium">{name}</td>
                <td className="py-3 pr-4 align-top whitespace-nowrap text-muted">{price}</td>
                <td className="py-3 align-top text-muted">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 className="font-display mt-12 text-2xl font-semibold">Loyalty card</h2>
        <p className="mt-2 text-sm text-muted">
          Ask for a loyalty card at the counter. Every drink punches one stamp;
          when you fill ten stamps, your next drink up to $6.00 is free.
          Cards never expire and can be shared within a household. We also
          count oat, almond, and decaf drinks — every paid drink earns a
          stamp.
        </p>

        <h2 className="font-display mt-12 text-2xl font-semibold">Gift cards</h2>
        <p className="mt-2 text-sm text-muted">
          Gift cards come in physical paper or digital form, from $5 to $100,
          and never expire. Digital cards are emailed instantly with a QR
          code. Unused cards can be refunded within 30 days of purchase; after
          that they stay valid forever but are non-refundable.
        </p>

        <h2 className="font-display mt-12 text-2xl font-semibold">Private hire</h2>
        <p className="mt-2 text-sm text-muted">
          The whole café is available for private events on Monday evenings —
          we host everything from birthday parties to offsite kickoffs. It is
          $350 per hour with a two-hour minimum, and that includes a barista,
          the space, tables for up to forty guests, and our standard menu. For
          birthday cakes and catering on top, see the catering list above and
          mention it in your booking email. Book at least ten days ahead;
          Monday nights are usually free.
        </p>
      </section>
      <DemoSiteFooter />
    </main>
  );
}