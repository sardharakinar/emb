import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { AccountHome } from '@/components/account/AccountHome';

export async function generateMetadata({ params }: PageProps<'/[locale]/account'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account', title: dict.account.title, noindex: true });
}

export default async function AccountPage({ params }: PageProps<'/[locale]/account'>) {
  await localeFrom(params);

  return (
    <div className="page">
      <AccountShell section="overview">
        <AccountHome />
      </AccountShell>
    </div>
  );
}
