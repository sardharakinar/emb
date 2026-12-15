import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { ProfileEditor } from '@/components/account/ProfileEditor';
import { getCategories, getCities, getMasterData } from '@/lib/api/server';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/profile'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/profile', title: dict.profile.title, noindex: true });
}

export default async function ProfilePage({ params }: PageProps<'/[locale]/account/profile'>) {
  await localeFrom(params);
  const [categories, cities, skills, software] = await Promise.all([getCategories(), getCities(), getMasterData('skill'), getMasterData('software')]);
  return (
    <div className="page">
      <AccountShell section="profile" role="worker">
        <ProfileEditor categories={categories} cities={cities} skills={skills} software={software} />
      </AccountShell>
    </div>
  );
}
