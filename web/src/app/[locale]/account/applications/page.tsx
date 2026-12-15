import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { ApplicationsList } from '@/components/account/ApplicationsList';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/applications'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/applications', title: dict.applications.title, noindex: true });
}

export default async function ApplicationsPage({ params }: PageProps<'/[locale]/account/applications'>) {
  await localeFrom(params);

  return (
    <div className="page">
      <AccountShell section="applications" role="worker">
        <ApplicationsList />
      </AccountShell>
    </div>
  );
}
