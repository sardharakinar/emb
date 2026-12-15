import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { getCategories, getCities } from '@/lib/api/server';
import { AccountShell } from '@/components/account/AccountShell';
import { AlertsManager } from '@/components/account/AlertsManager';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/alerts'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/alerts', title: dict.alerts.title, noindex: true });
}

export default async function AlertsPage({ params }: PageProps<'/[locale]/account/alerts'>) {
  await localeFrom(params);
  const [categories, cities] = await Promise.all([getCategories(), getCities()]);

  return (
    <div className="page">
      <AccountShell section="alerts" role="worker">
        <AlertsManager categories={categories} cities={cities} />
      </AccountShell>
    </div>
  );
}
