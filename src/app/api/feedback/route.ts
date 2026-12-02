import { timingSafeEqual } from "node:crypto";
import { recordFeedbackEvent } from "@/server/services/feedback";

export const dynamic = "force-dynamic";

const PUBLIC_EVENTS = new Set(["view", "click", "share", "save", "reaction"]);

function hasSecret(req: Request): boolean {
  const secret = process.env.FEEDBACK_WEBHOOK_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const eventType = String(body?.eventType ?? "");
  if (!PUBLIC_EVENTS.has(eventType) && !hasSecret(req)) {
    return Response.json({ error: "Editorial feedback requires FEEDBACK_WEBHOOK_SECRET" }, { status: 401 });
  }
  try {
    const id = await recordFeedbackEvent({
      articleId: Number.isInteger(body?.articleId) ? body.articleId : null,
      distributionPostId: Number.isInteger(body?.distributionPostId) ? body.distributionPostId : null,
      sourceId: Number.isInteger(body?.sourceId) ? body.sourceId : null,
      platform: typeof body?.platform === "string" ? body.platform.slice(0, 40) : "web",
      language: typeof body?.language === "string" ? body.language.slice(0, 12) : null,
      eventType,
      value: typeof body?.value === "number" ? body.value : 1,
      sentiment: typeof body?.sentiment === "number" ? body.sentiment : null,
      metadata: body?.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata) ? body.metadata : {},
    });
    return Response.json({ ok: true, id });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Feedback failed" }, { status: 400 });
  }
}
