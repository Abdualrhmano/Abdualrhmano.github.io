import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { distributionChannels, distributionPosts } from "@/db/schema";
import { requireAdmin } from "@/server/authentication/session";
import { distributionAction } from "../actions";
import { Badge, Msg, Panel, td, th } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function DistributionPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [channels, posts] = await Promise.all([
    db.select().from(distributionChannels).orderBy(distributionChannels.platform, distributionChannels.language),
    db
      .select({ post: distributionPosts, channelName: distributionChannels.name })
      .from(distributionPosts)
      .innerJoin(distributionChannels, eq(distributionChannels.id, distributionPosts.channelId))
      .orderBy(desc(distributionPosts.createdAt))
      .limit(80),
  ]);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-fg pb-4">
        <div>
          <p className="kicker">Admin</p>
          <h1 className="font-serif text-3xl font-bold">Distribution</h1>
        </div>
        <div className="flex gap-2">
          <Link className="btn" href="/en/admin">
            Dashboard
          </Link>
          <form action={distributionAction}>
            <input type="hidden" name="op" value="run" />
            <button className="btn btn-primary" type="submit">
              Run distribution
            </button>
          </form>
        </div>
      </header>
      <Msg msg={sp.msg} />
      <Panel title="Channels">
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => (
            <span key={c.id} className="chip">
              {c.key} · {c.enabled ? "enabled" : "disabled"} · {c.autoPublish && !c.requireApproval ? "auto" : "approval"}
            </span>
          ))}
        </div>
      </Panel>
      <Panel title="Latest drafts/posts">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse">
            <thead>
              <tr>
                <th className={th}>Status</th>
                <th className={th}>Channel</th>
                <th className={th}>Title</th>
                <th className={th}>Body preview</th>
                <th className={th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.map(({ post, channelName }) => (
                <tr key={post.id} className="border-t border-line">
                  <td className={td}>
                    <Badge>{post.status}</Badge>
                    {post.lastError && <p className="mt-1 max-w-48 text-xs text-muted">{post.lastError}</p>}
                  </td>
                  <td className={td}>
                    {channelName}
                    <br />
                    <span className="text-xs text-muted">{post.language}</span>
                  </td>
                  <td className={td}>
                    <a className="font-semibold hover:underline" href={post.articleUrl} target="_blank" rel="noopener noreferrer">
                      {post.title}
                    </a>
                  </td>
                  <td className={td}>
                    <p className="line-clamp-4 max-w-md whitespace-pre-line text-sm text-muted">{post.body}</p>
                  </td>
                  <td className={td}>
                    <div className="flex gap-2">
                      <form action={distributionAction}>
                        <input type="hidden" name="op" value="approve" />
                        <input type="hidden" name="id" value={post.id} />
                        <button className="btn" type="submit">
                          Approve
                        </button>
                      </form>
                      <form action={distributionAction}>
                        <input type="hidden" name="op" value="skip" />
                        <input type="hidden" name="id" value={post.id} />
                        <button className="btn" type="submit">
                          Skip
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </main>
  );
}
