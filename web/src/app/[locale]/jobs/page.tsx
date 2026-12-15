import { Suspense } from 'react';
import type { Metadata } from 'next';
import { JobSearchView } from '@/components/jobs/JobSearchView';
import { ListingSkeleton } from '@/components/ui/ListingSkeleton';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata, pageNumber } from '@/lib/seo';
import { JOB_QUERY_KEYS, pickQuery } from '@/lib/query';

export async function generateMetadata({ params, searchParams }: PageProps<'/[locale]/jobs'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const query = pickQuery(await searchParams, JOB_QUERY_KEYS);
  const dict = getDictionary(locale);
  return pageMetadata({
    locale,
    path: '/jobs',
    title: dict.meta.jobsTitle,
    description: dict.meta.jobsDescription,
    noindex: Object.keys(query).some((k) => k !== 'page'),
    page: pageNumber(query.page),
  });
}

async function Content({ params, searchParams }: PageProps<'/[locale]/jobs'>) {
  const locale = await localeFrom(params);
  const userQuery = pickQuery(await searchParams, JOB_QUERY_KEYS);
  return <JobSearchView locale={locale} basePath={`/${locale}/jobs`} pathQuery={{}} userQuery={userQuery} />;
}

export default function JobsPage(props: PageProps<'/[locale]/jobs'>) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
