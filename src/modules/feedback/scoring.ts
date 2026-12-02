/**
 * Feedback learning scores (pure).
 *
 * Signals are intentionally conservative: a source/topic/platform must accumulate several events
 * before it can move ranking or publication thresholds, and the adjustment is capped.
 */
export const FEEDBACK_EVENT_TYPES = [
  "view",
  "click",
  "share",
  "comment",
  "save",
  "reaction",
  "approve",
  "reject",
  "edit",
  "correction",
  "report",
] as const;
export type FeedbackEventType = (typeof FEEDBACK_EVENT_TYPES)[number];

const WEIGHTS: Record<string, number> = {
  view: 0.05,
  click: 0.35,
  share: 1,
  comment: 0.6,
  save: 0.8,
  reaction: 0.4,
  approve: 1,
  reject: -1,
  edit: -0.25,
  correction: -1.2,
  report: -1.5,
};

export interface FeedbackAggregate {
  positive: number;
  negative: number;
  sampleSize: number;
}

export function feedbackWeight(eventType: string, value = 1, sentiment?: number | null): number {
  const base = WEIGHTS[eventType] ?? 0;
  const sentimentPart = typeof sentiment === "number" ? Math.max(-1, Math.min(1, sentiment)) * 0.5 : 0;
  return (base + sentimentPart) * Math.max(0, Math.min(10, value || 1));
}

export function aggregateFeedback(events: { eventType: string; value?: number | null; sentiment?: number | null }[]): FeedbackAggregate {
  let positive = 0;
  let negative = 0;
  for (const e of events) {
    const w = feedbackWeight(e.eventType, e.value ?? 1, e.sentiment);
    if (w > 0) positive += w;
    else negative += Math.abs(w);
  }
  return { positive, negative, sampleSize: events.length };
}

export function learningScore(a: FeedbackAggregate): { score: number; confidence: number } {
  const smoothed = (a.positive + 2) / (a.positive + a.negative + 4); // 0..1, neutral = 0.5
  const score = Math.round((smoothed * 2 - 1) * 1000) / 1000; // -1..1
  const confidence = Math.round(Math.min(1, a.sampleSize / 20) * 1000) / 1000;
  return { score, confidence };
}

/** Small, capped adjustment to a 0..1 quality score. Returns 0 until enough feedback exists. */
export function qualityAdjustment(score: number, confidence: number, sampleSize: number, minSamples = 5): number {
  if (sampleSize < minSamples) return 0;
  return Math.round(Math.max(-0.06, Math.min(0.06, score * confidence * 0.06)) * 1000) / 1000;
}

export function isFeedbackEventType(value: string): value is FeedbackEventType {
  return (FEEDBACK_EVENT_TYPES as readonly string[]).includes(value);
}
