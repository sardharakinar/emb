import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { getDesigner, getMasterData } from '@/lib/api/server';
import { siteName } from '@/lib/api/config';
import { pageMetadata } from '@/lib/seo';
import { initials, masterLookup, placeText, rateText } from '@/lib/format';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { ContactButtons } from '@/components/contact/ContactButtons';
import { ReportButton } from '@/components/report/ReportButton';
import { experienceLabel } from '@/components/designers/DesignerCard';
import { DetailSkeleton } from '@/components/ui/ListingSkeleton';
import styles from './page.module.scss';

type Props = PageProps<'/[locale]/designer/[id]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const { id } = await params;
  const dict = getDictionary(locale);
  const d = await getDesigner(id);
  if (!d) return { title: dict.common.notFoundTitle, robots: { index: false } };
  const name = d.name || d.headline || dict.designers.title;
  const place = placeText(d.area, d.city, locale);
  return pageMetadata({
    locale,
    path: `/designer/${d.id}`,
    title: [name, place].filter(Boolean).join(' – '),
    description: [d.headline, experienceLabel(d.experienceYears, dict), place].filter(Boolean).join('. '),
  });
}

async function Content({ params }: Props) {
  const locale = await localeFrom(params);
  const { id } = await params;
  const dict = getDictionary(locale);
  const [d, software, skills, products] = await Promise.all([getDesigner(id), getMasterData('software'), getMasterData('skill'), getMasterData('product')]);
  if (!d) notFound();

  const t = dict.designer;
  const name = d.name || d.headline || '—';
  const place = placeText(d.area, d.city, locale);
  const path = `/${locale}/designer/${d.id}`;
  const softwareName = masterLookup(software, locale);
  const skillName = masterLookup(skills, locale);
  const productName = masterLookup(products, locale);
  const available = d.availability !== 'not-available';

  const facts: [string, string][] = [
    [t.location, place],
    [t.experience, experienceLabel(d.experienceYears, dict)],
    [t.rate, rateText(d.rate, dict, locale) || '—'],
    [t.availability, dict.enums.availability[d.availability as keyof typeof dict.enums.availability] ?? d.availability],
  ];

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: dict.common.home, href: `/${locale}` }, { label: dict.designers.title, href: `/${locale}/designers` }, { label: name }]} />
      <div className={styles.layout}>
        <article className={styles.main}>
          <header className={`card ${styles.head}`}>
            {d.photoUrl ? (
              <img src={d.photoUrl} alt={name} className={styles.avatar} width={96} height={96} decoding="async" />
            ) : (
              <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
            )}
            <div className={styles.who}>
              <h1>{name}</h1>
              {d.headline && d.name && <p className="muted">{d.headline}</p>}
              <div className="chips">
                {d.isFeatured && <span className="chip chip-featured">{dict.common.featured}</span>}
                {d.isVerified && <span className="chip chip-verified">{dict.common.verified}</span>}
                <span className={`chip ${available ? 'chip-approved' : 'chip-closed'}`}>{facts[3][1]}</span>
              </div>
            </div>
          </header>

          <dl className={`card ${styles.facts}`}>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          {d.about && (
            <section className={`card ${styles.section}`}>
              <h2>{t.about}</h2>
              <p className="prose">{d.about}</p>
            </section>
          )}

          <section className={`card ${styles.section}`}>
            {d.designCategories.length > 0 && (
              <>
                <h2>{t.designWork}</h2>
                <div className="chips">
                  {d.designCategories.map((c) => <span key={c} className="chip chip-soft">{dict.enums.designCategory[c as keyof typeof dict.enums.designCategory] ?? c}</span>)}
                </div>
              </>
            )}
            {d.software.length > 0 && (
              <>
                <h3>{t.software}</h3>
                <div className="chips">{d.software.map((s) => <span key={s} className="chip">{softwareName(s)}</span>)}</div>
              </>
            )}
            {d.skills.length > 0 && (
              <>
                <h3>{t.skills}</h3>
                <div className="chips">{d.skills.map((s) => <span key={s} className="chip">{skillName(s)}</span>)}</div>
              </>
            )}
            {d.products.length > 0 && (
              <>
                <h3>{t.products}</h3>
                <div className="chips">{d.products.map((p) => <span key={p} className="chip">{productName(p)}</span>)}</div>
              </>
            )}
          </section>

          <section className={`card ${styles.section}`}>
            <h2>{t.portfolio}</h2>
            {d.portfolio.length > 0 ? (
              <div className={styles.gallery}>
                {d.portfolio.map((p) => (
                  <figure key={p.id}>
                    <img src={p.url} alt={p.caption || name} loading="lazy" width={p.width ?? undefined} height={p.height ?? undefined} decoding="async" />
                    {p.caption && <figcaption className="subtle">{p.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            ) : (
              <p className="muted">{t.noPortfolio}</p>
            )}
          </section>
        </article>

        <aside className={styles.side}>
          <div className={`card ${styles.section}`}>
            <h2>{interpolate(t.contactTitle, { name })}</h2>
            <ContactButtons
              endpoint={`/designers/${d.id}/contact`}
              loginNext={path}
              whatsappText={interpolate(t.whatsappMessage, { name, site: siteName })}
            />
            <p className="subtle">{interpolate(t.memberSince, { date: formatDate(d.memberSince, locale) })}</p>
            <ReportButton targetType="designer" targetId={d.id} />
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function DesignerPage(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
