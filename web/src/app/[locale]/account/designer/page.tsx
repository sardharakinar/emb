import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AccountShell } from '@/components/account/AccountShell';
import { DesignerEditor } from '@/components/account/DesignerEditor';
import { getMasterData } from '@/lib/api/server';

export async function generateMetadata({ params }: PageProps<'/[locale]/account/designer'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/account/designer', title: dict.designerListing.title, noindex: true });
}

export default async function DesignerListingPage({ params }: PageProps<'/[locale]/account/designer'>) {
  await localeFrom(params);
  const [software, products] = await Promise.all([getMasterData('software'), getMasterData('product')]);
  return (
    <div className="page">
      <AccountShell section="designer" role="worker">
        <DesignerEditor software={software} products={products} />
      </AccountShell>
    </div>
  );
}
