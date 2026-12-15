import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { getCities, getMasterData, searchDesigners } from '@/lib/api/server';
import { pageMetadata, pageNumber } from '@/lib/seo';
import { masterLookup } from '@/lib/format';
import { DESIGNER_QUERY_KEYS, pickQuery } from '@/lib/query';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { DesignerCard } from '@/components/designers/DesignerCard';
import { DesignerFilters } from '@/components/designers/DesignerFilters';
import { AutoSubmitSelect } from '@/components/forms/AutoSubmitSelect';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListingSkeleton } from '@/components/ui/ListingSkeleton';
import styles from '@/components/jobs/JobSearchView.module.scss';

type Props = PageProps<'/[locale]/designers'>;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const query = pickQuery(await searchParams, DESIGNER_QUERY_KEYS);
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: '/designers',
    title: dict.meta.designersTitle,
    description: dict.meta.designersDescription,
    noindex: Object.keys(query).some((k) => k !== 'page'),
    page: pageNumber(query.page),
  });
}

async function Content({ params, searchParams }: Props) {
  const locale = await localeFrom(params);
  const query = pickQuery(await searchParams, DESIGNER_QUERY_KEYS);
  const dict = getDictionary(locale);
  const t = dict.designers;
  const [result, cities, software] = await Promise.all([searchDesigners(query), getCities(), getMasterData('software')]);
  const softwareName = masterLookup(software, locale);
  const cityPlace = result?.meta.filters?.city;
  const title = cityPlace ? interpolate(t.titleInCity, { city: localName(cityPlace.name, locale) }) : t.title;
  const total = result?.meta.total ?? 0;
  const basePath = `/${locale}/designers`;

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: dict.common.home, href: `/${locale}` }, { label: t.title, href: basePath }]} />
      <header className={styles.head}>
        <h1>{title}</h1>
        <p className="muted">{t.subtitle}</p>
      </header>
      <div className={styles.layout}>
        <DesignerFilters locale={locale} dict={dict} query={query} cities={cities} software={software} />
        <section aria-labelledby="results-count">
          <div className={styles.bar}>
            <p id="results-count"><strong>{total === 1 ? t.resultsOne : interpolate(t.results, { count: total })}</strong></p>
            <AutoSubmitSelect
              label={dict.jobs.sort}
              name="sort"
              value={query.sort || 'active'}
              options={[{ value: 'active', label: t.sortActive }, { value: 'experience', label: t.sortExperience }]}
              basePath={basePath}
              query={query}
            />
          </div>
          {result && result.items.length > 0 ? (
            <div className="grid-cards">
              {result.items.map((d) => <DesignerCard key={d.id} designer={d} locale={locale} dict={dict} softwareName={softwareName} />)}
            </div>
          ) : (
            <EmptyState title={t.noResults} text={t.noResultsHint} action={<Link href={basePath} className="btn btn-outline">{dict.jobs.clearAll}</Link>} />
          )}
          <Pagination basePath={basePath} query={query} page={result?.meta.page ?? 1} totalPages={result?.meta.totalPages ?? 0} dict={dict} />
        </section>
      </div>
    </div>
  );
}

export default function DesignersPage(props: Props) {
  return (
    <Suspense fallback={<ListingSkeleton grid />}>
      <Content {...props} />
    </Suspense>
  );
}
