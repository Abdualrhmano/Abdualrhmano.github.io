import { timingSafeEqual } from "node:crypto";
import { runDistribution } from "@/server/services/distribution";
import { recomputeLearningSignals } from "@/server/services/feedback";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorised(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ error: "Cron endpoint disabled (CRON_SECRET not set)" }, { status: 503 });
  if (!authorised(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const distribution = await runDistribution();
  const feedback = await recomputeLearningSignals();
  return Response.json({ ok: true, distribution, feedback });
}
