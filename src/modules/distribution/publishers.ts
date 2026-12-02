/**
 * Distribution publishers.
 *
 * Safety model: drafts are created automatically, but real posting happens only for channels that
 * are enabled, marked auto-publish, not requiring approval, and backed by credentials in the
 * server environment. A generic webhook adapter is included so the same drafts can be sent to
 * n8n/Zapier/Make or another approved automation layer without storing social tokens in the repo.
 */
export interface PublishRequest {
  platform: string;
  language: string;
  title: string;
  body: string;
  articleUrl: string;
  originalUrl: string;
  config: Record<string, unknown>;
}

export interface PublishResult {
  status: "published" | "skipped" | "failed";
  externalId?: string;
  message: string;
}

function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v || undefined;
}

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; json: any; text: string }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { ok: res.ok, status: res.status, json, text: text.slice(0, 500) };
}

export async function publishToPlatform(req: PublishRequest): Promise<PublishResult> {
  try {
    if (req.platform === "telegram") {
      const token = env("TELEGRAM_BOT_TOKEN");
      const chatId = typeof req.config.chatId === "string" ? req.config.chatId : env(`TELEGRAM_CHAT_ID_${req.language.toUpperCase()}`) ?? env("TELEGRAM_CHAT_ID");
      if (!token || !chatId) return { status: "skipped", message: "Telegram is not configured (TELEGRAM_BOT_TOKEN/chat id missing)" };
      const r = await postJson(`https://api.telegram.org/bot${token}/sendMessage`, {
        chat_id: chatId,
        text: req.body,
        disable_web_page_preview: false,
      });
      if (!r.ok || r.json?.ok === false) return { status: "failed", message: `Telegram rejected the post (${r.status}): ${r.text}` };
      return { status: "published", externalId: String(r.json?.result?.message_id ?? ""), message: "Published to Telegram" };
    }

    const webhook = env("DISTRIBUTION_WEBHOOK_URL");
    if (webhook) {
      const secret = env("DISTRIBUTION_WEBHOOK_SECRET");
      const r = await postJson(webhook, req, secret ? { authorization: `Bearer ${secret}` } : {});
      if (!r.ok) return { status: "failed", message: `Distribution webhook rejected the post (${r.status}): ${r.text}` };
      return { status: "published", externalId: String(r.json?.id ?? r.json?.externalId ?? ""), message: `Sent to distribution webhook for ${req.platform}` };
    }

    return { status: "skipped", message: `${req.platform} has no direct publisher configured; draft kept for review or webhook delivery` };
  } catch (e) {
    return { status: "failed", message: e instanceof Error ? e.message.slice(0, 300) : "publisher error" };
  }
}
