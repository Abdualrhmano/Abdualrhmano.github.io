import assert from "node:assert/strict";
import { test } from "node:test";
import { canAutoPublish, formatForPlatform, initialDistributionStatus } from "@/modules/distribution/format";
import { aggregateFeedback, learningScore, qualityAdjustment } from "@/modules/feedback/scoring";

test("distribution drafts are attributed, linked, and platform-sized", () => {
  const x = formatForPlatform({
    platform: "x",
    locale: "ar",
    title: "عنوان خبر مهم جدًا عن حدث عالمي كبير",
    summary: "ملخص قصير منسوب للمصدر دون نسخ المقال كاملًا.",
    sourceName: "Example News",
    articleUrl: "https://worldpulse.example/ar/article/story",
    originalUrl: "https://example.com/story",
    categoryName: "العالم",
  });
  assert.ok(x.body.length <= 280);
  assert.ok(x.body.includes("المصدر: Example News"));
  assert.ok(x.body.includes("https://worldpulse.example/ar/article/story"));

  const telegram = formatForPlatform({
    platform: "telegram",
    locale: "en",
    title: "Major event reported",
    summary: "A short attributed summary.",
    sourceName: "Example News",
    articleUrl: "https://worldpulse.example/en/article/story",
    originalUrl: "https://example.com/story",
  });
  assert.ok(telegram.body.includes("Source: Example News"));
  assert.ok(telegram.body.includes("https://example.com/story"));
});

test("automation queues non-sensitive posts and holds sensitive posts for approval", () => {
  assert.equal(initialDistributionStatus({ sensitive: false, autoPublish: true, requireApproval: false }), "queued");
  assert.equal(initialDistributionStatus({ sensitive: true, autoPublish: true, requireApproval: false }), "draft");
  assert.equal(canAutoPublish({ status: "draft", sensitive: true, autoPublish: true, requireApproval: false }), false);
  assert.equal(canAutoPublish({ status: "approved", sensitive: true, autoPublish: true, requireApproval: false }), true);
});

test("feedback learning is conservative until enough samples exist", () => {
  const few = aggregateFeedback([{ eventType: "share" }, { eventType: "share" }]);
  const fewScore = learningScore(few);
  assert.equal(qualityAdjustment(fewScore.score, fewScore.confidence, few.sampleSize, 5), 0);

  const many = aggregateFeedback(Array.from({ length: 20 }, () => ({ eventType: "share" })));
  const manyScore = learningScore(many);
  assert.ok(manyScore.score > 0);
  assert.ok(qualityAdjustment(manyScore.score, manyScore.confidence, many.sampleSize, 5) > 0);

  const bad = aggregateFeedback(Array.from({ length: 20 }, () => ({ eventType: "correction" })));
  const badScore = learningScore(bad);
  assert.ok(badScore.score < 0);
  assert.ok(qualityAdjustment(badScore.score, badScore.confidence, bad.sampleSize, 5) < 0);
});
