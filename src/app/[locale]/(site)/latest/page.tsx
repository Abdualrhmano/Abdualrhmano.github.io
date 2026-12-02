import { notFound } from "next/navigation";
import { isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { ListPage } from "@/components/news/ListPage";

export const dynamic = "force-dynamic";

export default async function LatestPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; mine?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale);
  return <ListPage title={d.latestNews} opts={{}} basePath={`/${locale}/latest`} page={Math.max(1, Number(sp.page) || 1)} mine={sp.mine === "1"} d={d} locale={locale} />;
}
