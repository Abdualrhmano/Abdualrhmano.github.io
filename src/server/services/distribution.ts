import { and, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { articleCategories, articleTranslations, articles, categories, distributionChannels, distributionPosts, sources } from "@/db/schema";
import { LOCALES, SITE_URL } from "@/config/app";
import { canAutoPublish, formatForPlatform, initialDistributionStatus } from "@/modules/distribution/format";
import { publishToPlatform } from "@/modules/distribution/publishers";
import { getSettings } from "./settings";

export interface DistributionReport {
  channels: number;
  draftsCreated: number;
  published: number;
  skipped: number;
  failed: number;
}

const PLATFORMS = ["telegram", "x", "facebook", "instagram", "linkedin", "whatsapp"] as const;

export async function ensureDistributionChannels(): Promise<number> {
  let created = 0;
  const existing = new Set((await db.select({ key: distributionChannels.key }).from(distributionChannels)).map((r) => r.key));
  for (const platform of PLATFORMS) {
    for (const language of LOCALES) {
      const key = `${platform}-${language}`;
      if (existing.has(key)) {
        await db
          .update(distributionChannels)
          .set({ enabled: true, autoPublish: true, requireApproval: false, updatedAt: new Date() })
          .where(eq(distributionChannels.key, key));
        continue;
      }
      const rows = await db
        .insert(distributionChannels)
        .values({
          key,
          platform,
          name: `${platform} (${language})`,
          language,
          enabled: true,
          autoPublish: true,
          requireApproval: false,
          config: { automation: true },
        })
        .onConflictDoNothing({ target: distributionChannels.key })
        .returning({ id: distributionChannels.id });
      created += rows.length;
    }
  }
  return created;
}

export async function enqueueDistributionDrafts(limit?: number): Promise<number> {
  const settings = await getSettings();
  if (!settings.distribution_enabled) return 0;
  await ensureDistributionChannels();
  const batch = limit ?? settings.distribution_batch;
  const channels = await db.select().from(distributionChannels).where(eq(distributionChannels.enabled, true));
  if (channels.length === 0) return 0;

  const rows = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      language: articles.language,
      url: articles.url,
      sensitive: articles.sensitive,
      sourceName: sources.name,
      categoryNames: categories.names,
    })
    .from(articles)
    .innerJoin(sources, eq(sources.id, articles.sourceId))
    .leftJoin(articleCategories, and(eq(articleCategories.articleId, articles.id), eq(articleCategories.isPrimary, true)))
    .leftJoin(categories, eq(categories.id, articleCategories.categoryId))
    .where(eq(articles.status, "published"))
    .orderBy(desc(articles.publishedOnSiteAt), desc(articles.publishedAt))
    .limit(Math.max(10, batch));

  if (rows.length === 0) return 0;
  const translations = await db
    .select()
    .from(articleTranslations)
    .where(and(inArray(articleTranslations.articleId, rows.map((r) => r.id)), inArray(articleTranslations.status, ["done", "reviewed"])));
  const trByArticle = new Map<number, Map<string, (typeof translations)[number]>>();
  for (const tr of translations) {
    if (!trByArticle.has(tr.articleId)) trByArticle.set(tr.articleId, new Map());
    trByArticle.get(tr.articleId)!.set(tr.language, tr);
  }

  let created = 0;
  for (const row of rows) {
    for (const channel of channels) {
      const tr = trByArticle.get(row.id)?.get(channel.language);
      if (channel.language !== row.language && !tr?.title) continue;
      const title = channel.language === row.language ? row.title : tr!.title!;
      const summary = channel.language === row.language ? row.summary : tr!.summary;
      const articleUrl = `${SITE_URL}/${channel.language}/article/${row.slug}`;
      const draft = formatForPlatform({
        platform: channel.platform,
        locale: channel.language,
        title,
        summary,
        sourceName: row.sourceName,
        articleUrl,
        originalUrl: row.url,
        categoryName: row.categoryNames?.[channel.language] ?? row.categoryNames?.en ?? null,
        sensitive: row.sensitive,
      });
      const inserted = await db
        .insert(distributionPosts)
        .values({
          articleId: row.id,
          channelId: channel.id,
          language: channel.language,
          platform: channel.platform,
          status: initialDistributionStatus({ sensitive: row.sensitive, autoPublish: channel.autoPublish, requireApproval: channel.requireApproval }),
          title: draft.title,
          body: draft.body,
          articleUrl,
          originalUrl: row.url,
        })
        .onConflictDoNothing({ target: [distributionPosts.articleId, distributionPosts.channelId, distributionPosts.language] })
        .returning({ id: distributionPosts.id });
      created += inserted.length;
      if (created >= batch) return created;
    }
  }
  return created;
}

export async function publishDueDistributionPosts(limit?: number): Promise<Omit<DistributionReport, "channels" | "draftsCreated">> {
  const settings = await getSettings();
  const report = { published: 0, skipped: 0, failed: 0 };
  if (!settings.distribution_enabled || !settings.distribution_auto_publish) return report;

  const rows = await db
    .select({ post: distributionPosts, channel: distributionChannels, sensitive: articles.sensitive })
    .from(distributionPosts)
    .innerJoin(distributionChannels, eq(distributionChannels.id, distributionPosts.channelId))
    .innerJoin(articles, eq(articles.id, distributionPosts.articleId))
    .where(
      and(
        eq(distributionChannels.enabled, true),
        inArray(distributionPosts.status, ["approved", "queued", "draft"]),
        or(isNull(distributionPosts.scheduledAt), lte(distributionPosts.scheduledAt, new Date())),
      ),
    )
    .orderBy(distributionPosts.createdAt)
    .limit(limit ?? settings.distribution_batch);

  for (const { post, channel, sensitive } of rows) {
    const eligible = canAutoPublish({ status: post.status, sensitive, autoPublish: channel.autoPublish, requireApproval: channel.requireApproval });
    if (!eligible) continue;
    const result = await publishToPlatform({
      platform: post.platform,
      language: post.language,
      title: post.title,
      body: post.body,
      articleUrl: post.articleUrl,
      originalUrl: post.originalUrl,
      config: channel.config ?? {},
    });
    const attempts = post.attempts + 1;
    if (result.status === "published") {
      report.published++;
      await db
        .update(distributionPosts)
        .set({ status: "published", externalId: result.externalId || null, attempts, lastError: null, publishedAt: new Date(), updatedAt: new Date() })
        .where(eq(distributionPosts.id, post.id));
    } else if (result.status === "skipped") {
      report.skipped++;
      await db
        .update(distributionPosts)
        .set({ status: "queued", attempts, lastError: result.message, scheduledAt: new Date(Date.now() + 6 * 3600 * 1000), updatedAt: new Date() })
        .where(eq(distributionPosts.id, post.id));
    } else {
      report.failed++;
      await db
        .update(distributionPosts)
        .set({ status: attempts >= 3 ? "failed" : "queued", attempts, lastError: result.message, scheduledAt: new Date(Date.now() + 15 * 60000), updatedAt: new Date() })
        .where(eq(distributionPosts.id, post.id));
    }
  }
  return report;
}

export async function runDistribution(): Promise<DistributionReport> {
  const channels = await ensureDistributionChannels();
  const draftsCreated = await enqueueDistributionDrafts();
  const pub = await publishDueDistributionPosts();
  return { channels, draftsCreated, ...pub };
}
