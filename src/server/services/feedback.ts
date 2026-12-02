import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { articleCategories, articles, categories, distributionPosts, feedbackEvents, learningSignals } from "@/db/schema";
import { aggregateFeedback, isFeedbackEventType, learningScore, qualityAdjustment } from "@/modules/feedback/scoring";
import { getSettings } from "./settings";

export interface FeedbackInput {
  articleId?: number | null;
  distributionPostId?: number | null;
  sourceId?: number | null;
  platform?: string | null;
  language?: string | null;
  eventType: string;
  value?: number;
  sentiment?: number | null;
  metadata?: Record<string, unknown>;
}

export async function recordFeedbackEvent(input: FeedbackInput): Promise<number> {
  if (!isFeedbackEventType(input.eventType)) throw new Error("Unknown feedback event type");
  let sourceId = input.sourceId ?? null;
  let language = input.language ?? null;
  let platform = input.platform ?? null;
  if (input.articleId && (!sourceId || !language)) {
    const [a] = await db.select({ sourceId: articles.sourceId, language: articles.language }).from(articles).where(eq(articles.id, input.articleId)).limit(1);
    sourceId = sourceId ?? a?.sourceId ?? null;
    language = language ?? a?.language ?? null;
  }
  if (input.distributionPostId && !platform) {
    const [p] = await db.select({ platform: distributionPosts.platform, language: distributionPosts.language, articleId: distributionPosts.articleId }).from(distributionPosts).where(eq(distributionPosts.id, input.distributionPostId)).limit(1);
    platform = p?.platform ?? null;
    language = language ?? p?.language ?? null;
  }
  const [row] = await db
    .insert(feedbackEvents)
    .values({
      articleId: input.articleId ?? null,
      distributionPostId: input.distributionPostId ?? null,
      sourceId,
      platform,
      language,
      eventType: input.eventType,
      value: Math.max(0, Math.min(10, input.value ?? 1)),
      sentiment: typeof input.sentiment === "number" ? Math.max(-1, Math.min(1, input.sentiment)) : null,
      metadata: input.metadata ?? {},
    })
    .returning({ id: feedbackEvents.id });
  return row.id;
}

type EventRow = { eventType: string; value: number; sentiment: number | null };

export async function recomputeLearningSignals(): Promise<{ signals: number; events: number }> {
  const settings = await getSettings();
  if (!settings.feedback_learning_enabled) return { signals: 0, events: 0 };
  const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
  const rows = await db
    .select({
      eventType: feedbackEvents.eventType,
      value: feedbackEvents.value,
      sentiment: feedbackEvents.sentiment,
      sourceId: feedbackEvents.sourceId,
      articleSourceId: articles.sourceId,
      language: feedbackEvents.language,
      articleLanguage: articles.language,
      platform: feedbackEvents.platform,
      categorySlug: categories.slug,
    })
    .from(feedbackEvents)
    .leftJoin(articles, eq(articles.id, feedbackEvents.articleId))
    .leftJoin(articleCategories, and(eq(articleCategories.articleId, articles.id), eq(articleCategories.isPrimary, true)))
    .leftJoin(categories, eq(categories.id, articleCategories.categoryId))
    .where(gte(feedbackEvents.createdAt, since));

  const groups = new Map<string, EventRow[]>();
  const add = (scope: string, key: string | number | null | undefined, e: EventRow) => {
    if (key === null || key === undefined || key === "") return;
    const k = `${scope}:${key}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  };
  for (const r of rows) {
    const e = { eventType: r.eventType, value: r.value, sentiment: r.sentiment };
    add("source", r.sourceId ?? r.articleSourceId, e);
    add("language", r.language ?? r.articleLanguage, e);
    add("platform", r.platform, e);
    add("category", r.categorySlug, e);
  }

  let signals = 0;
  for (const [k, events] of groups) {
    const [scope, ...rest] = k.split(":");
    const scopeKey = rest.join(":");
    const agg = aggregateFeedback(events);
    const { score, confidence } = learningScore(agg);
    await db
      .insert(learningSignals)
      .values({ scope, scopeKey, score, confidence, sampleSize: agg.sampleSize, positive: agg.positive, negative: agg.negative, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [learningSignals.scope, learningSignals.scopeKey],
        set: { score, confidence, sampleSize: agg.sampleSize, positive: agg.positive, negative: agg.negative, updatedAt: new Date() },
      });
    signals++;
  }
  return { signals, events: rows.length };
}

export async function getSourceLearningAdjustment(sourceId: number): Promise<number> {
  const settings = await getSettings();
  if (!settings.feedback_learning_enabled) return 0;
  const [signal] = await db
    .select()
    .from(learningSignals)
    .where(and(eq(learningSignals.scope, "source"), eq(learningSignals.scopeKey, String(sourceId))))
    .limit(1);
  if (!signal) return 0;
  return qualityAdjustment(signal.score, signal.confidence, signal.sampleSize, settings.feedback_min_samples);
}

export async function listLearningSignals(limit = 50) {
  return db.select().from(learningSignals).orderBy(desc(learningSignals.sampleSize), desc(learningSignals.updatedAt)).limit(limit);
}
