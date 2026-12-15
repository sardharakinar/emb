import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { AccountSettings } from '@/components/account/AccountSettings';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/settings'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/settings', title: dict.settings.title, noindex: true });
}

export default async function SettingsPage({ params }: PageProps<'/[locale]/account/settings'>) {
  await localeFrom(params);

  return (
    <div className="page">
      <AccountShell section="settings">
        <AccountSettings />
      </AccountShell>
    </div>
  );
}
