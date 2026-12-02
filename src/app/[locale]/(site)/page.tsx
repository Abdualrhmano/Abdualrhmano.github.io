import { notFound } from "next/navigation";
import { isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { getTrending, listArticles } from "@/server/repositories/news";
import { ArticleCard, CardGrid, Section } from "@/components/news/ArticleCard";
import { TrendingTopics } from "@/components/news/TrendingTopics";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale);
  const [{ items }, trends] = await Promise.all([
    listArticles({ locale, limit: 13, grouped: true, order: "coverage" }),
    getTrending(locale, 8),
  ]);
  const [lead, ...rest] = items;
  return (
    <>
      <section className="mb-8 border-b-2 border-fg pb-5">
        <p className="kicker">WorldPulse AI</p>
        <h1 className="mt-2 max-w-3xl font-serif text-4xl font-bold leading-tight sm:text-5xl">{d.siteTagline}</h1>
        <p className="mt-3 max-w-2xl text-muted">{d.footerAbout}</p>
      </section>
      {lead ? (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <ArticleCard card={lead} locale={locale} d={d} variant="lead" />
          <div className="grid gap-4">
            {rest.slice(0, 2).map((c) => (
              <ArticleCard key={c.id} card={c} locale={locale} d={d} variant="compact" />
            ))}
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">{d.noArticles}</p>
      )}
      <Section title={d.trendingTopics} href={`/${locale}/trending`} viewAll={d.viewAll}>
        <TrendingTopics items={trends} locale={locale} d={d} />
      </Section>
      <Section title={d.latestNews} href={`/${locale}/latest`} viewAll={d.viewAll}>
        <CardGrid items={rest.slice(2)} locale={locale} d={d} />
      </Section>
    </>
  );
}
