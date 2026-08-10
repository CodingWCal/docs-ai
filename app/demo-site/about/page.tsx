import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

export default function AboutPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="About us" />
      <section className="py-10 flex flex-col gap-6 text-sm text-muted">
        <p>
          Cedar &amp; Sage opened in April 2019 on the corner of Beacon and
          Bowdoin, founded by Maya Chen and Tom Okafor after three years of
          running a bakery stall at Boston farmers markets. The name comes from
          the street tree beside the door and the sage butter on our
          breakfast sandwich — two small things that make the place ours.
        </p>
        <p>
          We are a team of fourteen: two owners, three bakers, one roaster
          liaison, and eight baristas and kitchen staff. Every barista trains
          for three weeks before they touch the espresso machine, and every
          batch of bread is baked in-house — the sourdough starts with a
          72-hour fermentation, uses stone-milled flour from Maine Grains, and
          goes into the oven at 4:00 AM. If the loaves are late, the city
          smells it first.
        </p>
        <p>
          Our espresso is the house blend “Sage Attitude”: 60% Brazil, 40%
          Ethiopia, roasted every Tuesday for us by Boston Roasting Co. The
          pourover bar rotates single origins — in spring we pour an Ethiopia
          Guji washed, in fall a Colombia Huila. Ask for the flavor notes
          card; we laminate a new one every roast week.
        </p>
        <p>
          The flat white is our most ordered drink: a double ristretto with
          silky microfoam at about a 1:1.5 ratio, poured into a 12oz cup. You
          can get it in 16oz for $5.50, but we will quietly think it should
          have been a latte.
        </p>
        <p>
          We compost on Fridays, use completely compostable cups for
          takeaway, and give a 10% discount when you bring a reusable cup.
          Every Sunday evening our spent espresso grounds go to three
          community gardens in Beacon Hill. First Friday of every month is
          “Free Loaf Friday” — one sourdough loaf free with any purchase of
          $10 or more, while the morning batch lasts, which is usually about
          ten loaves.
        </p>
      </section>
      <DemoSiteFooter />
    </main>
  );
}