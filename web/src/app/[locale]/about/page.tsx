import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate } from '@/lib/i18n/format';
import { siteName } from '@/lib/api/config';
import { pageMetadata } from '@/lib/seo';
import { StaticPage } from '@/components/pages/StaticPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/about'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/about', title: dict.pages.about.title, description: interpolate(dict.pages.about.paragraphs[0], { site: siteName }).slice(0, 160) });
}

export default async function AboutPage({ params }: PageProps<'/[locale]/about'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return (
    <StaticPage locale={locale} dict={dict} title={dict.pages.about.title}>
      {dict.pages.about.paragraphs.map((p) => <p key={p}>{interpolate(p, { site: siteName })}</p>)}
    </StaticPage>
  );
}
