import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import styles from './StaticPage.module.scss';

export function StaticPage({ locale, dict, title, children }: { locale: Locale; dict: Dictionary; title: string; children: ReactNode }) {
  return (
    <div className="page">
      <div className={styles.wrap}>
        <Breadcrumbs items={[{ label: dict.common.home, href: `/${locale}` }, { label: title }]} />
        <h1>{title}</h1>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
}
