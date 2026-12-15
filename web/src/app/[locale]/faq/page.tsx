import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { StaticPage } from '@/components/pages/StaticPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/faq'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/faq', title: dict.pages.faq.title, description: dict.pages.faq.items[0].a });
}

export default async function FaqPage({ params }: PageProps<'/[locale]/faq'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return (
    <StaticPage locale={locale} dict={dict} title={dict.pages.faq.title}>
      {dict.pages.faq.items.map((f) => (
        <details key={f.q} className="card">
          <summary>{f.q}</summary>
          <p className="muted">{f.a}</p>
        </details>
      ))}
    </StaticPage>
  );
}
