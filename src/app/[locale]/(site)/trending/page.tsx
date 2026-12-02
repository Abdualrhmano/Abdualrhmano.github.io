import { notFound } from "next/navigation";
import { isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { getTrending } from "@/server/repositories/news";
import { TrendingTopics } from "@/components/news/TrendingTopics";

export const dynamic = "force-dynamic";

export default async function TrendingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale);
  const items = await getTrending(locale, 24);
  return (
    <>
      <header className="mb-5 border-b-2 border-fg pb-3">
        <h1 className="font-serif text-3xl font-bold sm:text-4xl">{d.trendingTopics}</h1>
        <p className="mt-1 text-sm text-muted">{d.trendNote}</p>
      </header>
      <TrendingTopics items={items} locale={locale} d={d} detailed />
    </>
  );
}
