import type { Metadata } from 'next';
import Link from 'next/link';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { getCategories, getCities, getMasterData, getPublicSettings, searchDesigners, searchJobs } from '@/lib/api/server';
import { siteName, siteUrl } from '@/lib/api/config';
import { pageMetadata } from '@/lib/seo';
import { masterLookup } from '@/lib/format';
import { HeroSearch } from '@/components/home/HeroSearch';
import { JobCard } from '@/components/jobs/JobCard';
import { DesignerCard } from '@/components/designers/DesignerCard';
import { JsonLd } from '@/components/seo/JsonLd';
import { ORGANIZATION_ID, organizationLd } from '@/components/seo/organizationLd';
import { Icon } from '@/components/ui/Icon';
import styles from './page.module.scss';

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return { ...pageMetadata({ locale, path: '/', title: dict.meta.homeTitle, description: dict.meta.siteDescription }), title: { absolute: `${dict.meta.homeTitle} | ${siteName}` } };
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  const t = dict.home;
  const [featured, latest, categories, cities, designers, software, settings] = await Promise.all([
    searchJobs({ featured: 'true', limit: '6' }),
    searchJobs({ limit: '6' }),
    getCategories(),
    getCities(),
    searchDesigners({ featured: 'true', limit: '3' }),
    getMasterData('software'),
    getPublicSettings(),
  ]);
  const softwareName = masterLookup(software, locale);
  const jobCount = (n: number) => (n === 1 ? t.jobCountOne : interpolate(t.jobCount, { count: n }));

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            organizationLd(settings),
            {
              '@type': 'WebSite',
              name: siteName,
              url: `${siteUrl}/${locale}`,
              inLanguage: locale,
              publisher: { '@id': ORGANIZATION_ID },
              potentialAction: { '@type': 'SearchAction', target: `${siteUrl}/${locale}/jobs?q={query}`, 'query-input': 'required name=query' },
            },
          ],
        }}
      />

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <span className={styles.badge}>{t.badge}</span>
            <h1>{t.heroTitle}</h1>
            <p>{t.heroText}</p>
            <ul className={styles.points}>
              <li><Icon name="check" /> {t.checked}</li>
              <li><Icon name="check" /> {t.languages}</li>
            </ul>
          </div>
          <HeroSearch categories={categories} cities={cities} />
        </div>
      </section>

      <div className={styles.sections}>
        {featured && featured.items.length > 0 && (
          <section>
            <div className="section-head">
              <div>
                <h2>{t.featuredJobs}</h2>
                <p>{t.featuredJobsSub}</p>
              </div>
              <Link href={`/${locale}/jobs`} className="btn btn-outline">{t.viewAllJobs}</Link>
            </div>
            <div className="grid-cards">
              {featured.items.map((job) => <JobCard key={job.id} job={job} locale={locale} dict={dict} variant="tile" />)}
            </div>
          </section>
        )}

        <section>
          <div className="section-head">
            <div>
              <h2>{t.byCategory}</h2>
            </div>
          </div>
          <div className={styles.tiles}>
            {categories.map((c) => (
              <Link key={c.id} href={`/${locale}/jobs?category=${c.slug}`} className={styles.tile}>
                <strong>{localName(c.name, locale)}</strong>
                <span className="subtle">{jobCount(c.jobCount ?? 0)}</span>
              </Link>
            ))}
          </div>
        </section>

        {latest && latest.items.length > 0 && (
          <section>
            <div className="section-head">
              <div>
                <h2>{t.latestJobs}</h2>
                <p>{t.latestJobsSub}</p>
              </div>
              <Link href={`/${locale}/jobs`} className="btn btn-outline">{t.viewAllJobs}</Link>
            </div>
            <div className={styles.list}>
              {latest.items.map((job) => <JobCard key={job.id} job={job} locale={locale} dict={dict} />)}
            </div>
          </section>
        )}

        <section>
          <div className="section-head">
            <div>
              <h2>{t.byCity}</h2>
            </div>
          </div>
          <div className="chips">
            {cities.map((c) => (
              <Link key={c.id} href={`/${locale}/jobs/${c.slug}`} className={`chip ${styles.cityChip}`}>
                <Icon name="pin" size={14} /> {localName(c.name, locale)}
              </Link>
            ))}
          </div>
        </section>

        <section className={styles.how}>
          <h2>{t.howItWorks}</h2>
          <ol>
            {t.steps.map((s, i) => (
              <li key={s.title} className="card">
                <span className={styles.stepNo}>{i + 1}</span>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {designers && designers.items.length > 0 && (
          <section>
            <div className="section-head">
              <div>
                <h2>{t.featuredDesigners}</h2>
                <p>{t.featuredDesignersSub}</p>
              </div>
              <Link href={`/${locale}/designers`} className="btn btn-outline">{t.viewAllDesigners}</Link>
            </div>
            <div className="grid-cards">
              {designers.items.map((d) => <DesignerCard key={d.id} designer={d} locale={locale} dict={dict} softwareName={softwareName} />)}
            </div>
          </section>
        )}

        <section className={styles.faq}>
          <h2>{t.faqTitle}</h2>
          {t.faq.map((f) => (
            <details key={f.q} className="card">
              <summary>{f.q}</summary>
              <p className="muted">{f.a}</p>
            </details>
          ))}
        </section>
      </div>
    </>
  );
}
