import { Suspense } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate } from '@/lib/i18n/format';
import { siteName } from '@/lib/api/config';
import { PopularCities } from './PopularCities';
import styles from './Footer.module.scss';

const YEAR = new Date().getFullYear();

export function Footer({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const b = `/${locale}`;
  const f = dict.footer;
  const columns = [
    { title: f.forWorkers, links: [[`${b}/jobs`, f.findJobs], [`${b}/register/worker`, f.registerWorker], [`${b}/designers`, f.designerDirectory]] },
    { title: f.forEmployers, links: [[`${b}/register/employer`, f.postJob], [`${b}/register/employer`, f.registerEmployer], [`${b}/designers`, f.findDesigners]] },
    { title: f.company, links: [[`${b}/about`, f.about], [`${b}/contact`, f.contact], [`${b}/faq`, f.faq]] },
    { title: f.legal, links: [[`${b}/privacy`, f.privacy], [`${b}/terms`, f.terms]] },
  ];

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <div className={styles.brand}>
          <strong>{siteName}</strong>
          <p>{f.tagline}</p>
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title} className={styles.col}>
            <p>{c.title}</p>
            {c.links.map(([href, label]) => (
              <Link key={label} href={href}>{label}</Link>
            ))}
          </nav>
        ))}
      </div>
      <Suspense fallback={null}>
        <PopularCities locale={locale} dict={dict} />
      </Suspense>
      <div className={styles.bottom}>{interpolate(f.rights, { year: YEAR, site: siteName })}</div>
    </footer>
  );
}
