import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

const CATERING = [
  ["Pastry box", "$42.00", "A dozen assorted: croissants, almond croissants, and morning buns. Feeds a meeting room."],
  ["Sandwich platter", "$65.00", "Eight grilled cheese halves and eight breakfast sandwich halves, served warm, serves 8 to 10."],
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
          Delivery is free within 2 miles of 12 Beacon Street and costs $15
          past that. Orders need at least 48 hours notice and a $75 minimum.
          Email hello@bread.and.sage with “CATERING” in the subject line, or
          call (617) 555-0142 before 5:00 PM on weekdays. If you need a
          pastry box for tomorrow and we hear from you before noon, we can
          usually do it.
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
          Pick up a loyalty card at the counter. Every paid drink earns one
          stamp, and ten stamps get you any drink up to $6.00 free. Oat,
          almond, and decaf all count. Cards never expire and can be shared
          within a household.
        </p>

        <h2 className="font-display mt-12 text-2xl font-semibold">Gift cards</h2>
        <p className="mt-2 text-sm text-muted">
          Gift cards run from $5 to $100, in physical paper form or digital.
          Digital cards are emailed instantly with a QR code and never
          expire. Unused cards can be refunded within 30 days of purchase;
          after that they stay valid forever but are non-refundable.
        </p>

        <h2 className="font-display mt-12 text-2xl font-semibold">Private hire</h2>
        <p className="mt-2 text-sm text-muted">
          The whole café is yours on Monday evenings, for anything from a
          birthday party to an offsite kickoff. It costs $350 per hour with a
          two-hour minimum, and that covers a barista, the space, tables for
          up to forty guests, and our standard menu. Want catering on top?
          Mention it in the booking email and see the list above. Book at
          least ten days ahead; Monday nights are usually free.
        </p>
      </section>
      <DemoSiteFooter />
    </main>
  );
}