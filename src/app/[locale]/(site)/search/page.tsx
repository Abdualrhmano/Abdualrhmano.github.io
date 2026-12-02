import { notFound } from "next/navigation";
import { isLocale } from "@/config/app";
import { getDict } from "@/i18n/dictionaries";
import { ListPage } from "@/components/news/ListPage";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string; mine?: string; sort?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  if (!isLocale(locale)) notFound();
  const d = getDict(locale);
  const q = (sp.q ?? "").slice(0, 200);
  const sort = sp.sort === "coverage" ? "coverage" : sp.sort === "latest" ? "latest" : "relevant";
  return (
    <>
      <form className="mb-5 flex gap-2" action={`/${locale}/search`} method="get" role="search">
        <input className="input" name="q" defaultValue={q} placeholder={d.searchPlaceholder} aria-label={d.search} />
        <select className="input max-w-44" name="sort" defaultValue={sort} aria-label={d.sortBy}>
          <option value="relevant">{d.sortRelevant}</option>
          <option value="latest">{d.sortLatest}</option>
          <option value="coverage">{d.sortCoverage}</option>
        </select>
        <button className="btn btn-primary" type="submit">
          {d.search}
        </button>
      </form>
      <ListPage title={q ? `${d.search}: ${q}` : d.search} opts={{ q, sort }} basePath={`/${locale}/search`} page={Math.max(1, Number(sp.page) || 1)} mine={sp.mine === "1"} d={d} locale={locale} />
    </>
  );
}
