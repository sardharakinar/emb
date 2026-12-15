'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { localName } from '@/lib/i18n/format';
import { Icon } from '@/components/ui/Icon';
import type { Category, Location } from '@/types/api';
import styles from './HeroSearch.module.scss';

const DESIGN_CATEGORIES = ['punching', 'digitizing', 'sketching', 'hand-work-design', 'print-design'] as const;

export function HeroSearch({ categories, cities }: { categories: Category[]; cities: Location[] }) {
  const { locale, dict } = useI18n();
  const [tab, setTab] = useState<'jobs' | 'designers'>('jobs');
  const t = dict.home;
  const jobs = tab === 'jobs';

  return (
    <div className={styles.box}>
      <div className={styles.tabs} role="tablist">
        <button type="button" role="tab" aria-selected={jobs} className={jobs ? styles.active : ''} onClick={() => setTab('jobs')}>{t.tabJobs}</button>
        <button type="button" role="tab" aria-selected={!jobs} className={!jobs ? styles.active : ''} onClick={() => setTab('designers')}>{t.tabDesigners}</button>
      </div>
      <form key={tab} action={`/${locale}/${tab}`} method="get" className={styles.form} role="tabpanel">
        <label className="field">
          {jobs ? t.whatJobs : t.whatDesigners}
          <select className="select" name="category" defaultValue="">
            <option value="">{jobs ? t.allCategories : t.allDesignCategories}</option>
            {jobs
              ? categories.map((c) => <option key={c.id} value={c.slug}>{localName(c.name, locale)}</option>)
              : DESIGN_CATEGORIES.map((c) => <option key={c} value={c}>{dict.enums.designCategory[c]}</option>)}
          </select>
        </label>
        <label className="field">
          {dict.jobs.city}
          <select className="select" name="city" defaultValue="">
            <option value="">{dict.jobs.anyCity}</option>
            {cities.map((c) => <option key={c.id} value={c.slug}>{localName(c.name, locale)}</option>)}
          </select>
        </label>
        <button type="submit" className="btn btn-accent btn-lg">
          <Icon name="search" /> {jobs ? t.searchJobs : t.searchDesigners}
        </button>
      </form>
    </div>
  );
}
