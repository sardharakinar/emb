import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { pageMetadata } from '@/lib/seo';
import { StaticPage } from '@/components/pages/StaticPage';

const UPDATED = '2026-12-14T00:00:00+05:30';

export async function generateMetadata({ params }: PageProps<'/[locale]/privacy'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/privacy', title: dict.pages.privacy.title, description: dict.pages.privacy.sections[0].p });
}

export default async function PrivacyPage({ params }: PageProps<'/[locale]/privacy'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  const t = dict.pages.privacy;
  return (
    <StaticPage locale={locale} dict={dict} title={t.title}>
      <p className="subtle">{interpolate(t.updated, { date: formatDate(UPDATED, locale) })}</p>
      <p className="alert alert-info">{t.draftNote}</p>
      {t.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          <p>{s.p}</p>
        </section>
      ))}
    </StaticPage>
  );
}
