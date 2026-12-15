import Link from 'next/link';
import type { Location, MasterItem } from '@/types/api';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { CityAreaFields } from '@/components/forms/CityAreaFields';
import styles from '@/components/jobs/Filters.module.scss';

const DESIGN_CATEGORIES = ['punching', 'digitizing', 'sketching', 'hand-work-design', 'print-design'] as const;
const AVAILABILITY = ['available', 'open-to-freelance', 'not-available'] as const;
const RATE_PER = ['design', 'piece', 'day', 'month'] as const;
const EXPERIENCE_STEPS = [1, 3, 5, 10];

type Props = { locale: Locale; dict: Dictionary; query: Record<string, string>; cities: Location[]; software: MasterItem[] };

export function DesignerFilters({ locale, dict, query, cities, software }: Props) {
  const t = dict.designers;
  const selectedCats = new Set((query.category || '').split(',').filter(Boolean));
  const selectedSoftware = new Set((query.software || '').split(',').filter(Boolean));

  return (
    <details className={styles.wrap} open>
      <summary className={styles.summary}>{dict.jobs.openFilters}</summary>
      <form action={`/${locale}/designers`} method="get" className={`card ${styles.form}`}>
        <div className={styles.head}>
          <h2>{dict.jobs.filters}</h2>
          <Link href={`/${locale}/designers`} className="btn-link">{dict.jobs.clearAll}</Link>
        </div>

        <label className="field">
          {t.searchLabel}
          <input className="input" type="search" name="q" defaultValue={query.q} placeholder={t.searchPlaceholder} maxLength={80} />
        </label>

        <fieldset className={styles.group}>
          <legend>{t.category}</legend>
          {DESIGN_CATEGORIES.map((c) => (
            <label key={c} className="check">
              <input type="checkbox" name="category" value={c} defaultChecked={selectedCats.has(c)} />
              {dict.enums.designCategory[c]}
            </label>
          ))}
        </fieldset>

        <CityAreaFields cities={cities} city={query.city} area={query.area} />

        {software.length > 0 && (
          <fieldset className={styles.group}>
            <legend>{t.software}</legend>
            {software.map((s) => (
              <label key={s.id} className="check">
                <input type="checkbox" name="software" value={s.slug} defaultChecked={selectedSoftware.has(s.slug)} />
                {localName(s.name, locale)}
              </label>
            ))}
          </fieldset>
        )}

        <label className="field">
          {t.experience}
          <select className="select" name="minExperience" defaultValue={query.minExperience || ''}>
            <option value="">{t.anyExperience}</option>
            {EXPERIENCE_STEPS.map((n) => <option key={n} value={n}>{interpolate(t.yearsPlus, { count: n })}</option>)}
          </select>
        </label>

        <label className="field">
          {t.availability}
          <select className="select" name="availability" defaultValue={query.availability || ''}>
            <option value="">{t.anyAvailability}</option>
            {AVAILABILITY.map((a) => <option key={a} value={a}>{dict.enums.availability[a]}</option>)}
          </select>
        </label>

        <label className="field">
          {t.rate}
          <select className="select" name="ratePer" defaultValue={query.ratePer || ''}>
            <option value="">{t.anyRate}</option>
            {RATE_PER.map((r) => <option key={r} value={r}>{dict.enums.ratePer[r]}</option>)}
          </select>
        </label>

        {query.sort && <input type="hidden" name="sort" value={query.sort} />}
        <button type="submit" className="btn btn-primary btn-block">{t.search}</button>
      </form>
    </details>
  );
}
