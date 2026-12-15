import Link from 'next/link';
import type { Category, Location, MasterItem } from '@/types/api';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { formatNumber, interpolate, localName } from '@/lib/i18n/format';
import { CityAreaFields } from '@/components/forms/CityAreaFields';
import styles from './Filters.module.scss';

const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'] as const;
const SALARY_STEPS = [10000, 15000, 20000, 30000];
const RADIUS_KM = [2, 5, 10];

type Props = {
  locale: Locale;
  dict: Dictionary;
  query: Record<string, string>;
  categories: Category[];
  cities: Location[];
  products: MasterItem[];
};

export function JobFilters({ locale, dict, query, categories, cities, products }: Props) {
  const selectedCats = new Set((query.category || '').split(',').filter(Boolean));
  const selectedTypes = new Set((query.jobType || '').split(',').filter(Boolean));
  const t = dict.jobs;

  return (
    <details className={styles.wrap} open>
      <summary className={styles.summary}>{t.openFilters}</summary>
      <form action={`/${locale}/jobs`} method="get" className={`card ${styles.form}`}>
        <div className={styles.head}>
          <h2>{t.filters}</h2>
          <Link href={`/${locale}/jobs`} className="btn-link">{t.clearAll}</Link>
        </div>

        <label className="field">
          {t.search}
          <input className="input" type="search" name="q" defaultValue={query.q} placeholder={t.searchPlaceholder} maxLength={80} />
        </label>

        <fieldset className={styles.group}>
          <legend>{t.category}</legend>
          {categories.map((c) => (
            <label key={c.id} className="check">
              <input type="checkbox" name="category" value={c.slug} defaultChecked={selectedCats.has(c.slug)} />
              {localName(c.name, locale)}
            </label>
          ))}
        </fieldset>

        <CityAreaFields cities={cities} city={query.city} area={query.area} radius={query.radiusKm} radiusOptions={RADIUS_KM} />

        <fieldset className={styles.group}>
          <legend>{t.jobType}</legend>
          {JOB_TYPES.map((type) => (
            <label key={type} className="check">
              <input type="checkbox" name="jobType" value={type} defaultChecked={selectedTypes.has(type)} />
              {dict.enums.jobType[type]}
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.group}>
          <legend>{t.experience}</legend>
          {[['', t.expAll], ['fresher', t.fresher], ['experienced', t.experienced]].map(([value, label]) => (
            <label key={value} className="check">
              <input type="radio" name="experience" value={value} defaultChecked={(query.experience || '') === value} />
              {label}
            </label>
          ))}
        </fieldset>

        <label className="field">
          {t.minSalary}
          <select className="select" name="minSalary" defaultValue={query.minSalary || ''}>
            <option value="">{dict.common.any}</option>
            {SALARY_STEPS.map((s) => (
              <option key={s} value={s}>{interpolate(t.perMonthPlus, { amount: formatNumber(s, locale) })}</option>
            ))}
          </select>
        </label>

        {products.length > 0 && (
          <label className="field">
            {t.product}
            <select className="select" name="product" defaultValue={query.product || ''}>
              <option value="">{t.anyProduct}</option>
              {products.map((p) => (
                <option key={p.id} value={p.slug}>{localName(p.name, locale)}</option>
              ))}
            </select>
          </label>
        )}

        <label className="check">
          <input type="checkbox" name="verified" value="true" defaultChecked={query.verified === 'true'} />
          {t.verifiedOnly}
        </label>
        <label className="check">
          <input type="checkbox" name="workFromHome" value="true" defaultChecked={query.workFromHome === 'true'} />
          {t.workFromHomeOnly}
        </label>

        {query.sort && <input type="hidden" name="sort" value={query.sort} />}
        <button type="submit" className="btn btn-primary btn-block">{t.showJobs}</button>
      </form>
    </details>
  );
}
