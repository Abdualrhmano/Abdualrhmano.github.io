import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { articles, distributionPosts, feedbackEvents, learningSignals, sources } from "@/db/schema";
import { requireAdmin } from "@/server/authentication/session";
import { controlAction, logoutAction } from "./actions";
import { Msg, Panel, Stat } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

async function count(table: any) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(table);
  return r.n;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const [articleCount, sourceCount, draftCount, feedbackCount, signalCount] = await Promise.all([
    count(articles),
    count(sources),
    db.select({ n: sql<number>`count(*)::int` }).from(distributionPosts).then((r) => r[0].n),
    count(feedbackEvents),
    count(learningSignals),
  ]);
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-fg pb-4">
        <div>
          <p className="kicker">WorldPulse AI</p>
          <h1 className="font-serif text-3xl font-bold">Admin</h1>
          <p className="text-sm text-muted">{admin.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="btn" type="submit">
            Logout
          </button>
        </form>
      </header>
      <Msg msg={sp.msg} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Articles" value={articleCount} />
        <Stat label="Sources" value={sourceCount} />
        <Stat label="Distribution posts" value={draftCount} />
        <Stat label="Feedback events" value={feedbackCount} />
        <Stat label="Learning signals" value={signalCount} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Automation">
          <div className="flex flex-wrap gap-2">
            <form action={controlAction}>
              <input type="hidden" name="op" value="collect" />
              <button className="btn btn-primary" type="submit">
                Run full cycle
              </button>
            </form>
            <form action={controlAction}>
              <input type="hidden" name="op" value="process" />
              <button className="btn" type="submit">
                Process queue
              </button>
            </form>
            <form action={controlAction}>
              <input type="hidden" name="op" value="trends" />
              <button className="btn" type="submit">
                Recompute trends
              </button>
            </form>
          </div>
          <p className="mt-3 text-sm text-muted">The full cycle collects, processes, translates, recomputes trends, creates distribution drafts, and updates learning signals.</p>
        </Panel>
        <Panel title="Distribution & learning">
          <div className="flex flex-wrap gap-2">
            <Link className="btn" href="/en/admin/distribution">
              Distribution queue
            </Link>
            <Link className="btn" href="/en/admin/feedback">
              Feedback learning
            </Link>
          </div>
          <p className="mt-3 text-sm text-muted">External posting stays off until distribution_auto_publish and channel rules allow it.</p>
        </Panel>
      </div>
    </main>
  );
}
