import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { all } from "@/lib/db";
import AssistantActions from "@/components/assistant-actions";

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

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const assistant = await all<AssistantRow>(
    "SELECT * FROM assistants WHERE id = ? AND owner_id = ?",
    [id, session.ownerId],
  );
  const a = assistant[0];
  if (!a) {
    redirect("/app");
  }

  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-6 py-10">
      <header className="mb-8">
        <Link href="/app" className="text-sm text-muted hover:text-ink">
          ← All assistants
        </Link>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight">
          {a.name}
        </h1>
        <p className="font-mono text-sm text-muted">{a.site_url}</p>
      </header>

      <section className="card flex flex-col gap-3 p-5">
        <h2 className="font-display text-lg font-semibold">
          Install the widget
        </h2>
        <p className="text-sm text-muted">
          Copy this snippet just before{" "}
          <code className="font-mono">&lt;/body&gt;</code> on every page of
          your site. Your customers don&apos;t need accounts.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-ink p-4 font-mono text-xs text-white">
          {`<script src="https://docsai-hult.vercel.app/api/widget/${
            a.embed_key
          }.js" async defer></script>`}
        </pre>
      </section>

      <section className="card mt-6 flex flex-col gap-4 p-5">
        <AssistantActions assistantId={a.id} initialStatus={a.status} />
      </section>
    </main>
  );
}