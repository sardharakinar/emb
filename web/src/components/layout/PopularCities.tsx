import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { getCities, getSitemapSummary } from '@/lib/api/server';
import styles from './Footer.module.scss';

const LIMIT = 12;

async function popular() {
  try {
    const [summary, cities] = await Promise.all([getSitemapSummary(), getCities()]);
    const bySlug = new Map(cities.map((c) => [c.slug, c]));
    return summary.landings
      .filter((l) => l.category === null && bySlug.has(l.city))
      .slice(0, LIMIT)
      .map((l) => bySlug.get(l.city)!);
  } catch {
    return [];
  }
}

export async function PopularCities({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const cities = await popular();
  if (!cities.length) return null;
  return (
    <nav aria-label={dict.footer.jobsByCity} className={styles.cities}>
      <p>{dict.footer.jobsByCity}</p>
      <ul>
        {cities.map((c) => (
          <li key={c.slug}>
            <Link href={`/${locale}/jobs/${c.slug}`}>{interpolate(dict.meta.jobsInCity, { city: localName(c.name, locale) })}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
