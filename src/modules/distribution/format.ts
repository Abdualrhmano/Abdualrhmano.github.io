/**
 * Platform-specific copy generation (pure).
 *
 * The platform never republishes a full article. Every draft is a short attributed summary plus
 * links back to the WorldPulse article page and the original publisher.
 */
import { truncate } from "@/utils/text";

export const DISTRIBUTION_PLATFORMS = ["telegram", "x", "facebook", "instagram", "linkedin", "whatsapp", "webhook"] as const;
export type DistributionPlatform = (typeof DISTRIBUTION_PLATFORMS)[number];

export interface DistributionInput {
  platform: string;
  locale: string;
  title: string;
  summary: string | null;
  sourceName: string;
  articleUrl: string;
  originalUrl: string;
  categoryName?: string | null;
  sensitive?: boolean;
}

export interface DistributionDraft {
  title: string;
  body: string;
  hashtags: string[];
}

const LIMITS: Record<string, number> = {
  x: 280,
  telegram: 1024,
  whatsapp: 1000,
  facebook: 1800,
  instagram: 2200,
  linkedin: 1800,
  webhook: 4000,
};

function tag(value: string): string {
  const cleaned = value.replace(/[^\p{L}\p{N}]+/gu, "");
  return cleaned ? `#${cleaned.slice(0, 40)}` : "";
}

export function formatForPlatform(input: DistributionInput): DistributionDraft {
  const platform = (DISTRIBUTION_PLATFORMS as readonly string[]).includes(input.platform) ? input.platform : "webhook";
  const limit = LIMITS[platform] ?? 1200;
  const summary = input.summary?.trim() || input.title;
  const sourceLine = input.locale === "ar" ? `المصدر: ${input.sourceName}` : input.locale === "fr" ? `Source : ${input.sourceName}` : `Source: ${input.sourceName}`;
  const readLine = input.locale === "ar" ? "التفاصيل والمصدر الأصلي:" : input.locale === "fr" ? "Détails et source originale :" : "Details and original source:";
  const hashtags = [tag("WorldPulse"), input.categoryName ? tag(input.categoryName) : "", input.sensitive ? tag(input.locale === "ar" ? "قيد_التحقق" : "Developing") : ""].filter(Boolean);

  if (platform === "x") {
    const suffix = `\n${sourceLine}\n${input.articleUrl} ${hashtags.join(" ")}`.trim();
    const room = Math.max(40, limit - suffix.length - 1);
    return { title: input.title, body: `${truncate(`${input.title} — ${summary}`, room)}\n${suffix}`.slice(0, limit), hashtags };
  }

  const body = [
    input.title,
    "",
    summary,
    "",
    sourceLine,
    `${readLine} ${input.articleUrl}`,
    input.originalUrl !== input.articleUrl ? input.originalUrl : "",
    hashtags.join(" "),
  ]
    .filter((x) => x !== "")
    .join("\n");
  return { title: input.title, body: truncate(body, limit), hashtags };
}

export function isDistributionPlatform(value: string): value is DistributionPlatform {
  return (DISTRIBUTION_PLATFORMS as readonly string[]).includes(value);
}

export function initialDistributionStatus(input: { sensitive?: boolean; autoPublish: boolean; requireApproval: boolean }): "queued" | "draft" {
  return !input.sensitive && input.autoPublish && !input.requireApproval ? "queued" : "draft";
}

export function canAutoPublish(input: { status: string; sensitive?: boolean; autoPublish: boolean; requireApproval: boolean }): boolean {
  return input.status === "approved" || (!input.sensitive && input.autoPublish && !input.requireApproval);
}
