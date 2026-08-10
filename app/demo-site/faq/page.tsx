import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

const QA = [
  ["How much is a flat white?", "A 12oz flat white is $5.00; a 16oz is $5.50. It is a double ristretto with silky microfoam. It is our most ordered drink."],
  ["What time do you open?", "We open at 7:00 AM every single day, including weekends and federal holidays."],
  ["When do you close?", "7:00 PM Monday through Thursday, 9:00 PM Friday and Saturday, 6:00 PM Sunday. The kitchen closes 30 minutes before."],
  ["Do you have vegan options?", "Yes. The vegan chocolate cake ($6.00), hummus & vegetable toast ($7.50), and cold brew are fully vegan. Oat milk is available on any drink for an extra $0.75."],
  ["Is the banana bread gluten-free?", "Yes, the banana bread is gluten-free ($4.25). The rest of our pastries are not, and the kitchen is not certified allergen-free."],
  ["Where are you located?", "12 Beacon Street, Boston, MA 02108, at the corner of Beacon and Bowdoin. Two blocks from Government Center station on the Green Line."],
  ["Do you have free WiFi?", "Yes. Network “CedarSage”, password “mostly-bread”. A two-hour courtesy limit applies when we are busy."],
  ["Are dogs allowed?", "Dogs are welcome on the patio, with water bowls provided. Only service animals may come inside."],
  ["How does the loyalty card work?", "Ask at the counter. Every paid drink earns one stamp, and ten stamps get you any drink up to $6.00 free. Cards never expire."],
  ["Are gift cards refundable?", "Unused gift cards can be refunded within 30 days of purchase. They never expire, but after 30 days they are non-refundable."],
  ["Can I return my food?", "Prepared food is non-refundable, but we will always remake or swap an item you don’t like. Just ask. Packaged goods like loaves and bagged coffee can be exchanged within 14 days with a receipt."],
  ["Do you host events?", "Yes. Open mic every Tuesday from 7 to 9 PM, trivia every Thursday at 8 PM, and the whole café is available for private hire on Monday evenings ($350/hour, two-hour minimum). See the Events page."],
  ["Do you cater?", "Yes. Minimum $75 order, 48 hours notice, free delivery within 2 miles. See Catering & Pricing for the full list."],
  ["Is there parking?", "Metered street parking on Beacon Street and the surrounding block, plus Beacon Garage at 25 Beacon Street about two minutes away ($3/hour for the first two hours). A Bluebikes station sits at the corner of Beacon and Bowdoin."],
  ["Is the café accessible?", "Yes. Step-free entrance on the Bowdoin Street side and an accessible bathroom. We can also bring a chair and table to you; just ask at the counter."],
  ["Do you take reservations?", "We are first-come, first-served for everyday tables. Groups of six or more can call ahead (617) 555-0142 and we will hold a table for fifteen minutes."],
] as const;

export default function FaqPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="FAQ" />
      <section className="py-10">
        <div className="flex flex-col gap-4">
          {QA.map(([q, a]) => (
            <details key={q} className="card p-5">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-3 text-sm text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
      <DemoSiteFooter />
    </main>
  );
}