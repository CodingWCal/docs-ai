import { DemoSiteHeader, DemoSiteFooter } from "../_nav";

const WEEK = [
  ["Monday", "7:00 AM – 7:00 PM", "Kitchen closes 6:30 PM. Private hire available after 7:00 PM."],
  ["Tuesday", "7:00 AM – 7:00 PM", "Open mic tonight, 7:00–9:00 PM — the café stays open late."],
  ["Wednesday", "7:00 AM – 7:00 PM", "Kitchen closes 6:30 PM."],
  ["Thursday", "7:00 AM – 7:00 PM", "Trivia at 8:00 PM — café stays open to 9:00 PM."],
  ["Friday", "7:00 AM – 9:00 PM", "Kitchen closes 8:30 PM. Busiest day — come before 9 AM."],
  ["Saturday", "7:00 AM – 9:00 PM", "Kids story time at 10:00 AM in the back room."],
  ["Sunday", "7:00 AM – 6:00 PM", "Kitchen closes 5:30 PM. Grounds go to the gardens tonight."],
] as const;

export default function HoursPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[880px] flex-col px-6 py-14">
      <DemoSiteHeader title="Hours" />
      <section className="py-10">
        <p className="text-sm text-muted">
          We open every single day at 7:00 in the morning — never later, even
          on federal holidays. Closing times vary: 7:00 PM Monday through
          Thursday, 9:00 PM Friday and Saturday, and 6:00 PM on Sunday. The
          kitchen stops taking hot food orders 30 minutes before the café
          closes; drinks and cold items are available until close.
        </p>
        <table className="mt-6 w-full text-left text-sm">
          <tbody>
            {WEEK.map(([day, hours, note]) => (
              <tr key={day} className="border-b border-(--border)">
                <td className="py-3 pr-4 align-top font-medium">{day}</td>
                <td className="py-3 pr-4 align-top whitespace-nowrap text-muted">{hours}</td>
                <td className="py-3 align-top text-muted">{note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2 className="font-display mt-12 text-2xl font-semibold">Good to know</h2>
        <ul className="mt-4 flex flex-col gap-3 text-sm text-muted">
          <li>Free WiFi for customers — network “CedarSage”, password “mostly-bread”. A two-hour courtesy limit applies on busy afternoons.</li>
          <li>The patio is dog friendly with water bowls; dogs may not come inside (service animals always welcome).</li>
          <li>Step-free entrance on the Bowdoin Street side, accessible bathroom, and a quiet table near the window you can ask for.</li>
          <li>We stay open on Thanksgiving morning until 12:00 PM — regular hours resume Friday.</li>
          <li>During Boston Marathon week hours don’t change; watch the street for detours that sometimes reach Bowdoin Street.</li>
        </ul>
      </section>
      <DemoSiteFooter />
    </main>
  );
}