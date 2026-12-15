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

const OWN_KEYS = JOB_QUERY_KEYS.filter((k) => k !== 'city');

export async function generateMetadata({ params, searchParams }: PageProps<'/[locale]/jobs/[city]'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const { city } = await params;
  const dict = getDictionary(locale);
  const query = pickQuery(await searchParams, OWN_KEYS);
  const result = await searchJobs(searchQuery(query, { city }));
  const place = result?.meta.filters?.city;
  if (!result || !place) return { title: dict.common.notFoundTitle, robots: { index: false } };
  const name = localName(place.name, locale);
  const { total, totalPages } = result.meta;
  const page = pageNumber(query.page);
  return pageMetadata({
    locale,
    path: `/jobs/${city}`,
    title: interpolate(dict.meta.jobsInCity, { city: name }),
    description: total ? interpolate(dict.meta.jobsInCityDescription, { count: total, city: name }) : dict.meta.jobsDescription,
    noindex: total === 0 || page > totalPages || Object.keys(query).some((k) => k !== 'page'),
    page,
  });
}

async function Content({ params, searchParams }: PageProps<'/[locale]/jobs/[city]'>) {
  const locale = await localeFrom(params);
  const { city } = await params;
  const userQuery = pickQuery(await searchParams, OWN_KEYS);
  return <JobSearchView locale={locale} basePath={`/${locale}/jobs/${city}`} pathQuery={{ city }} userQuery={userQuery} />;
}

export default function CityJobsPage(props: PageProps<'/[locale]/jobs/[city]'>) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
