import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { resolveCategory } from "@/server/repositories/news";
import { ListPage } from "@/components/news/ListPage";
import { alternatesFor } from "@/utils/seo";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ locale: string; category: string }>; searchParams: Promise<{ page?: string; mine?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, category } = await params;
  if (!isLocale(locale)) return {};
  const c = await resolveCategory(category, undefined, locale);
  return c ? { title: c.parent.name, alternates: alternatesFor(`/${category}`, locale) } : {};
}

export default async function CategoryPage({ params, searchParams }: P) {
  const { locale, category } = await params;
  const sp = await searchParams;
  if (!isLocale(locale)) notFound();
  const c = await resolveCategory(category, undefined, locale);
  if (!c) notFound();
  const d = getDict(locale);
  return (
    <ListPage
      title={c.parent.name}
      opts={{ categoryId: c.parent.id }}
      basePath={`/${locale}/${category}`}
      page={Math.max(1, Number(sp.page) || 1)}
      mine={sp.mine === "1"}
      d={d}
      locale={locale}
      chips={c.parent.children.map((s) => ({ href: `/${locale}/${category}/${s.slug}`, label: s.name }))}
      breadcrumb={
        <nav className="mb-2 text-xs text-muted">
          <Link href={`/${locale}`} className="hover:underline">
            {d.home}
          </Link>{" "}
          / {c.parent.name}
        </nav>
      }
    />
  );
}
