import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { NotificationsList } from '@/components/account/NotificationsList';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/notifications'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/notifications', title: dict.notifications.title, noindex: true });
}

export default async function NotificationsPage({ params }: PageProps<'/[locale]/account/notifications'>) {
  await localeFrom(params);

  return (
    <div className="page">
      <AccountShell section="notifications">
        <NotificationsList />
      </AccountShell>
    </div>
  );
}
