import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { MyJobsList } from '@/components/account/employer/MyJobsList';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/jobs'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/jobs', title: dict.myJobs.title, noindex: true });
}

export default async function MyJobsPage({ params }: PageProps<'/[locale]/account/jobs'>) {
  await localeFrom(params);
  return (
    <div className="page">
      <AccountShell section="jobs" role="employer">
        <MyJobsList />
      </AccountShell>
    </div>
  );
}
