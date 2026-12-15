import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { SavedList } from '@/components/account/SavedList';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/saved'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/saved', title: dict.saved.title, noindex: true });
}

export default async function SavedJobsPage({ params }: PageProps<'/[locale]/account/saved'>) {
  await localeFrom(params);

  return (
    <div className="page">
      <AccountShell section="saved" role="worker">
        <SavedList />
      </AccountShell>
    </div>
  );
}
