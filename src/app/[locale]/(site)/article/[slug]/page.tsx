import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LANGUAGE_NAMES, SITE_URL, dirOf, isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { getArticleDetail } from "@/server/repositories/news";
import { CardGrid, Section } from "@/components/news/ArticleCard";
import { FeedbackBeacon } from "@/components/news/FeedbackBeacon";
import { InterestTracker, ShareButtons } from "@/components/shared/ClientBits";
import { formatDateTime } from "@/components/shared/format";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const detail = await getArticleDetail(slug, locale);
  if (!detail) return {};
  const tr = detail.translations.find((t) => t.language === locale);
  return { title: tr?.title ?? detail.article.title, description: tr?.summary ?? detail.article.summary ?? undefined };
}

export default async function ArticlePage({ params }: P) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale);
  const detail = await getArticleDetail(slug, locale);
  if (!detail) notFound();
  const { article: a, source: s } = detail;
  const tr = detail.translations.find((t) => t.language === locale && a.language !== locale);
  const title = tr?.title ?? a.title;
  const summary = tr?.summary ?? a.summary;
  const shownLang = tr ? locale : a.language;
  const url = `${SITE_URL}/${locale}/article/${a.slug}`;
  return (
    <article className="mx-auto max-w-4xl">
      <FeedbackBeacon articleId={a.id} locale={locale} />
      {detail.category && <InterestTracker slug={detail.category.slug} />}
      <nav className="mb-4 text-xs text-muted">
        <Link href={`/${locale}`} className="hover:underline">
          {d.home}
        </Link>
        {detail.category && (
          <>
            {" / "}
            <Link href={`/${locale}/${detail.category.slug}`} className="hover:underline">
              {detail.category.name}
            </Link>
          </>
        )}
      </nav>
      <header className="border-b-2 border-fg pb-5">
        <div className="flex flex-wrap gap-2">
          {detail.category && <span className="kicker">{detail.category.name}</span>}
          {a.sensitive && <span className="chip">{d.developing}</span>}
          {tr && <span className="chip">{d.translatedByAI}</span>}
        </div>
        <h1 className="mt-3 font-serif text-3xl font-bold leading-tight sm:text-5xl" lang={shownLang} dir={dirOf(shownLang)}>
          {title}
        </h1>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span>
            {d.originalPublisher}: <strong className="text-fg">{s.name}</strong>
          </span>
          <span>
            {d.publishedAt}: <time dateTime={a.publishedAt.toISOString()}>{formatDateTime(a.publishedAt, locale)}</time>
          </span>
          <span>
            {d.originalLanguage}: {LANGUAGE_NAMES[a.language] ?? a.language}
          </span>
        </div>
      </header>

      <section className="card mt-6 p-5 sm:p-7">
        <h2 className="kicker">{a.summaryMethod === "ai" ? d.aiSummary : d.publisherExcerpt}</h2>
        {summary ? (
          <p className="mt-3 text-lg leading-relaxed" lang={shownLang} dir={dirOf(shownLang)}>
            {summary}
          </p>
        ) : (
          <p className="mt-3 text-muted">{d.noSummary}</p>
        )}
        <p className="mt-4 text-xs text-muted">{d.aiNote}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a className="btn btn-primary" href={a.url} target="_blank" rel="noopener noreferrer">
            {d.readOriginal}
          </a>
          <ShareButtons url={url} title={title} labels={{ share: d.share, copyLink: d.copyLink, linkCopied: d.linkCopied }} />
        </div>
      </section>

      {detail.topics.length > 0 && (
        <section className="mt-6">
          <h2 className="kicker">{d.topics}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {detail.topics.map((t) => (
              <span key={t.slug} className="chip">
                {t.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {detail.coverage.length > 0 && (
        <Section title={d.compareCoverage} note={d.sameEvent}>
          <ul className="grid gap-3">
            {detail.coverage.map((c) => (
              <li key={c.id} className="card p-4">
                <Link className="font-serif text-lg font-bold hover:underline" href={`/${locale}/article/${c.slug}`}>
                  {c.trTitle && c.language !== locale ? c.trTitle : c.title}
                </Link>
                <p className="mt-1 text-xs text-muted">
                  {c.sourceName} · {formatDateTime(c.publishedAt, locale)}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {detail.related.length > 0 && (
        <Section title={d.relatedArticles}>
          <CardGrid items={detail.related} locale={locale} d={d} />
        </Section>
      )}
    </article>
  );
}
