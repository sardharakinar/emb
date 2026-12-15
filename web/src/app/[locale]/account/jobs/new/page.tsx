import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { JobEditor } from '@/components/account/employer/JobEditor';
import { getCategories, getCities, getMasterData } from '@/lib/api/server';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/jobs/new'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/jobs/new', title: dict.jobForm.newTitle, noindex: true });
}

export default async function NewJobPage({ params }: PageProps<'/[locale]/account/jobs/new'>) {
  await localeFrom(params);
  const [categories, cities, skills, products, education] = await Promise.all([
    getCategories(),
    getCities(),
    getMasterData('skill'),
    getMasterData('product'),
    getMasterData('education'),
  ]);
  return (
    <div className="page">
      <AccountShell section="postJob" role="employer">
        <JobEditor categories={categories} cities={cities} skills={skills} products={products} education={education} />
      </AccountShell>
    </div>
  );
}
