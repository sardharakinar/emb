import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { CompanyEditor } from '@/components/account/employer/CompanyEditor';
import { getCities, getMasterData } from '@/lib/api/server';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/company'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/company', title: dict.company.title, noindex: true });
}

export default async function CompanyPage({ params }: PageProps<'/[locale]/account/company'>) {
  await localeFrom(params);
  const [cities, products] = await Promise.all([getCities(), getMasterData('product')]);
  return (
    <div className="page">
      <AccountShell section="company" role="employer">
        <CompanyEditor cities={cities} products={products} />
      </AccountShell>
    </div>
  );
}
