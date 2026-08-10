import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

const DRINKS = [
  ["Filter coffee", "$3.00", "Single origin, brewed to order, served 12oz. Dine-in guests get a free refill on the house blend before 10 AM."],
  ["Espresso", "$2.75", "Double shot basis. Our house blend is “Sage Attitude”, 60% Brazil, 40% Ethiopia."],
  ["Flat white", "$5.00 (12oz) / $5.50 (16oz)", "Double ristretto with silky microfoam, around 1:1.5 milk to espresso. Our most ordered drink."],
  ["Latte", "$4.75", "Double espresso with steamed milk. Oat milk adds $0.75, almond adds $0.50."],
  ["Cappuccino", "$4.75", "Double espresso with thick foam, 1:1:1 in the traditional style."],
  ["Mocha", "$5.25", "House chocolate ganache, espresso, steamed milk. Whipped cream on request."],
  ["Cold brew", "$5.00", "Steeped 18 hours, served over ice. Creamy version adds $0.75. Vegan as served."],
  ["Chai latte", "$4.50", "Spiced chai concentrate with cardamom, ginger, and cinnamon, steamed milk."],
  ["Matcha latte", "$5.25", "Ceremonial-grade matcha whisked to order."],
  ["Hot chocolate", "$4.25 (kids $3.00)", "60% dark chocolate, topped with marshmallow or cream."],
  ["Fresh orange juice", "$4.00", "Pressed each morning, 250ml glass."],
] as const;

const FOOD = [
  ["Sourdough loaf", "$5.50", "Whole loaf. Baked at 4 AM with a 72-hour fermentation, stone-milled flour from Maine Grains."],
  ["Croissant", "$3.25", "Butter croissant, laminated in-house daily. Almond croissant is $4.00."],
  ["Bagel", "$3.00", "Plain, sesame, or everything. Toasted on request, served with whipped butter."],
  ["Breakfast sandwich", "$8.50", "Egg, aged cheddar, sage butter on our sourdough. Served until the kitchen closes, 30 minutes before café close."],
  ["Grilled cheese", "$9.00", "Three cheeses, aged cheddar, gruyère, and mozzarella, on sourdough. Bowl of heirloom tomato soup adds $2.00."],
  ["Hummus & vegetable toast", "$7.50", "Roast vegetables, whipped lemon hummus, seeds on seeded sourdough. Vegan."],
  ["Vegan chocolate cake", "$6.00 (slice)", "Molten-centered, cocoa-forward, dairy and egg free. Our most asked-about dessert."],
  ["Banana bread", "$4.25", "Gluten-free banana bread, baked daily, toasted on request."],
] as const;

export default function MenuPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="Menu & prices" />
      <section className="py-10">
        <p className="text-sm text-muted">
          Bread and pastries are baked in-house starting at 4:00 AM. Milk, oat,
          and almond are always available. Oat adds $0.75 to a drink, almond
          adds $0.50. The whole menu is served all day, not just at breakfast.
        </p>
        <h2 className="font-display mt-10 text-2xl font-semibold">Drinks</h2>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {DRINKS.map(([name, price, note]) => (
              <tr key={name} className="border-b border-(--border)">
                <td className="py-3 pr-4 align-top font-medium">{name}</td>
                <td className="py-3 pr-4 align-top whitespace-nowrap text-muted">{price}</td>
                <td className="py-3 align-top text-muted">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2 className="font-display mt-12 text-2xl font-semibold">Food</h2>
        <table className="mt-4 w-full text-left text-sm">
          <tbody>
            {FOOD.map(([name, price, note]) => (
              <tr key={name} className="border-b border-(--border)">
                <td className="py-3 pr-4 align-top font-medium">{name}</td>
                <td className="py-3 pr-4 align-top whitespace-nowrap text-muted">{price}</td>
                <td className="py-3 align-top text-muted">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-8 text-sm text-muted">
          Dietary notes: the vegan chocolate cake, hummus &amp; vegetable
          toast, and cold brew are fully vegan. The banana bread is
          gluten-free. Everything else contains gluten, dairy, and eggs. Tell
          us about allergies at the counter. We keep prep areas separate, but
          the kitchen is not certified allergen-free.
        </p>
      </section>
      <DemoSiteFooter />
    </main>
  );
}