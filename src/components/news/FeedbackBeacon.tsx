"use client";
import { useEffect } from "react";

export function FeedbackBeacon({ articleId, locale }: { articleId: number; locale: string }) {
  useEffect(() => {
    const key = `wp_view_${articleId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch("/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ articleId, language: locale, platform: "web", eventType: "view", value: 1 }),
      keepalive: true,
    }).catch(() => {});
  }, [articleId, locale]);
  return null;
}
