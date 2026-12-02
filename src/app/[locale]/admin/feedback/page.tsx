import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { feedbackEvents } from "@/db/schema";
import { requireAdmin } from "@/server/authentication/session";
import { listLearningSignals } from "@/server/services/feedback";
import { feedbackAction } from "../actions";
import { Badge, Msg, Panel, td, th } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [signals, events] = await Promise.all([
    listLearningSignals(80),
    db.select().from(feedbackEvents).orderBy(desc(feedbackEvents.createdAt)).limit(50),
  ]);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-fg pb-4">
        <div>
          <p className="kicker">Admin</p>
          <h1 className="font-serif text-3xl font-bold">Feedback learning</h1>
        </div>
        <div className="flex gap-2">
          <Link className="btn" href="/en/admin">
            Dashboard
          </Link>
          <form action={feedbackAction}>
            <input type="hidden" name="op" value="recompute" />
            <button className="btn btn-primary" type="submit">
              Recompute signals
            </button>
          </form>
        </div>
      </header>
      <Msg msg={sp.msg} />
      <Panel title="Learning signals">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                <th className={th}>Scope</th>
                <th className={th}>Key</th>
                <th className={th}>Score</th>
                <th className={th}>Confidence</th>
                <th className={th}>Samples</th>
                <th className={th}>Positive / negative</th>
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className={td}>
                    <Badge>{s.scope}</Badge>
                  </td>
                  <td className={td}>{s.scopeKey}</td>
                  <td className={td}>{s.score.toFixed(3)}</td>
                  <td className={td}>{s.confidence.toFixed(3)}</td>
                  <td className={td}>{s.sampleSize}</td>
                  <td className={td}>
                    {s.positive.toFixed(2)} / {s.negative.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Recent feedback events">
        <ul className="grid gap-2">
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-2 text-sm">
              <Badge>{e.eventType}</Badge>
              <span>{e.platform ?? "web"}</span>
              <span className="text-muted">{e.language ?? ""}</span>
              <span className="text-muted">{e.createdAt.toISOString()}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </main>
  );
}
