import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { all } from "@/lib/db";
import AssistantCreate from "@/components/assistant-create";

interface AssistantRow {
  id: string;
  name: string;
  slug: string;
  site_url: string;
  status: string;
  embed_key: string;
  created_at: number;
}

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const assistants = await all<AssistantRow>(
    "SELECT * FROM assistants WHERE owner_id = ? ORDER BY created_at DESC",
    [session.ownerId],
  );

  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-accent">
            DocsAI
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
            Your assistants
          </h1>
        </div>
        <form action="/api/logout" method="post">
          <button className="rounded-full border border-border px-5 py-2 text-sm hover:bg-surface">
            Log out ({session.email})
          </button>
        </form>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          {assistants.length === 0 ? (
            <div className="card flex flex-col items-start gap-3 p-8">
              <h2 className="font-display text-xl font-semibold">
                No assistants yet
              </h2>
              <p className="text-sm text-muted">
                Create your first assistant on the right — we&apos;ll index
                your website and hand you a copy-paste widget.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {assistants.map((a) => (
                <li key={a.id} className="card flex items-center justify-between p-5">
                  <div>
                    <p className="font-medium">{a.name}</p>
                    <p className="font-mono text-xs text-muted">{a.site_url}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        a.status === "ready"
                          ? "bg-accent-2/10 text-accent-2"
                          : "bg-black/5 text-muted"
                      }`}
                    >
                      {a.status}
                    </span>
                    <a
                      href={`/app/${a.id}`}
                      className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white hover:opacity-90"
                    >
                      Open
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div>
          <AssistantCreate />
        </div>
      </div>
    </main>
  );
}