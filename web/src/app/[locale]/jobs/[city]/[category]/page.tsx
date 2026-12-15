import { Suspense } from 'react';
import type { Metadata } from 'next';
import { JobSearchView } from '@/components/jobs/JobSearchView';
import { ListingSkeleton } from '@/components/ui/ListingSkeleton';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { searchJobs } from '@/lib/api/server';
import { pageMetadata, pageNumber } from '@/lib/seo';
import { JOB_QUERY_KEYS, pickQuery, searchQuery } from '@/lib/query';

type Props = PageProps<'/[locale]/jobs/[city]/[category]'>;
const OWN_KEYS = JOB_QUERY_KEYS.filter((k) => k !== 'city' && k !== 'category');

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const { city, category } = await params;
  const dict = getDictionary(locale);
  const query = pickQuery(await searchParams, OWN_KEYS);
  const result = await searchJobs(searchQuery(query, { city, category }));
  const cityPlace = result?.meta.filters?.city;
  const categoryPlace = result?.meta.filters?.categories?.[0];
  if (!result || !cityPlace || !categoryPlace || category.includes(',')) return { title: dict.common.notFoundTitle, robots: { index: false } };
  const vars = { category: localName(categoryPlace.name, locale), city: localName(cityPlace.name, locale) };
  const { total, totalPages } = result.meta;
  const page = pageNumber(query.page);
  return pageMetadata({
    locale,
    path: `/jobs/${city}/${category}`,
    title: interpolate(dict.meta.categoryJobsInCity, vars),
    description: total ? interpolate(dict.meta.categoryJobsInCityDescription, { ...vars, count: total }) : dict.meta.jobsDescription,
    noindex: total === 0 || page > totalPages || Object.keys(query).some((k) => k !== 'page'),
    page,
  });
}

async function Content({ params, searchParams }: Props) {
  const locale = await localeFrom(params);
  const { city, category } = await params;
  const userQuery = pickQuery(await searchParams, OWN_KEYS);
  return <JobSearchView locale={locale} basePath={`/${locale}/jobs/${city}/${category}`} pathQuery={{ city, category }} userQuery={userQuery} />;
}

export default function CategoryCityJobsPage(props: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
