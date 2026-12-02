/**
 * Duplicate detection (pure).
 *
 * Two items are duplicates only when they are near-identical reports of the same headline within
 * the comparison window. Different wording about the same event is NOT a duplicate; clustering
 * handles that case separately.
 */
import { jaccard, normalizeTitle, tokenize, trigramSimilarity } from "@/utils/text";

export interface DuplicateCandidate {
  title: string;
  titleNorm?: string;
  publishedAt: Date;
  sourceId: number;
}

export interface DuplicateVerdict {
  duplicate: boolean;
  score: number;
  reason: "exact" | "trigram" | "tokens" | "same-publisher" | "none";
}

export function compareForDuplicate(a: DuplicateCandidate, b: DuplicateCandidate, windowHours = 48): DuplicateVerdict {
  const hours = Math.abs(a.publishedAt.getTime() - b.publishedAt.getTime()) / 3600000;
  if (hours > windowHours) return { duplicate: false, score: 0, reason: "none" };

  const aNorm = a.titleNorm ?? normalizeTitle(a.title);
  const bNorm = b.titleNorm ?? normalizeTitle(b.title);
  if (aNorm && aNorm === bNorm) return { duplicate: true, score: 1, reason: "exact" };

  const trigram = trigramSimilarity(aNorm, bNorm);
  if (trigram >= 0.92) return { duplicate: true, score: trigram, reason: "trigram" };

  const tokens = jaccard(tokenize(aNorm), tokenize(bNorm));
  if (tokens >= 0.85) return { duplicate: true, score: tokens, reason: "tokens" };
  if (a.sourceId === b.sourceId && Math.max(tokens, trigram) >= 0.8) {
    return { duplicate: true, score: Math.max(tokens, trigram), reason: "same-publisher" };
  }
  return { duplicate: false, score: Math.max(tokens, trigram), reason: "none" };
}
