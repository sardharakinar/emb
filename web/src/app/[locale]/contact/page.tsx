import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPublicSettings } from '@/lib/api/server';
import { pageMetadata } from '@/lib/seo';
import { digitsOnly } from '@/lib/format';
import { StaticPage } from '@/components/pages/StaticPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/contact'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/contact', title: dict.pages.contact.title, description: dict.pages.contact.intro });
}

export default async function ContactPage({ params }: PageProps<'/[locale]/contact'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  const t = dict.pages.contact;
  const c = (await getPublicSettings())?.contact ?? {};
  const rows: [string, React.ReactNode][] = [];
  if (c.email) rows.push([t.email, <a key="e" href={`mailto:${c.email}`}>{c.email}</a>]);
  if (c.phone) rows.push([t.phone, <a key="p" href={`tel:${c.phone}`}>{c.phone}</a>]);
  if (c.whatsapp) rows.push([t.whatsapp, <a key="w" href={`https://wa.me/${digitsOnly(c.whatsapp)}`} target="_blank" rel="noopener noreferrer">{c.whatsapp}</a>]);
  if (c.address) rows.push([t.address, <span key="a" className="prose">{c.address}</span>]);

  return (
    <StaticPage locale={locale} dict={dict} title={t.title}>
      <p>{t.intro}</p>
      {rows.length ? (
        <dl className="card">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="muted">{t.notSet}</p>
      )}
    </StaticPage>
  );
}
