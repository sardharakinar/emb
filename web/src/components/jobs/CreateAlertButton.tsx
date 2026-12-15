'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { errorText } from '@/lib/errors';
import { Icon } from '@/components/ui/Icon';
import styles from './JobSearchView.module.scss';

type Props = { category?: string; city?: string; area?: string; jobType?: string };

export function CreateAlertButton({ category, city, area, jobType }: Props) {
  const { locale, dict } = useI18n();
  const { status, user, authRequest } = useAuth();
  const t = dict.alerts;
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (status === 'authenticated' && user?.role !== 'worker') return null;
  if (!category && !city) return <p className={`subtle ${styles.alertHint}`}><Icon name="bell" size={16} /> {t.fromSearchHint}</p>;

  if (status !== 'authenticated') {
    return (
      <Link href={`/${locale}/login`} className={`btn btn-outline btn-sm ${styles.alertBtn}`}>
        <Icon name="bell" size={16} /> {t.loginToAlert}
      </Link>
    );
  }

  async function create() {
    setState('busy');
    setError(null);
    try {
      const body: Record<string, string> = {};
      if (category) body.category = category;
      if (city) body.city = city;
      if (area) body.area = area;
      if (jobType) body.jobType = jobType;
      await authRequest('/me/job-alerts', { method: 'POST', body });
      setState('done');
    } catch (err) {
      setError(errorText(err, dict));
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <p className={styles.alertHint} role="status">
        <Icon name="check" size={16} /> {t.fromSearchSaved} <Link href={`/${locale}/account/alerts`}>{t.viewAlerts}</Link>
      </p>
    );
  }

  return (
    <div className={styles.alertHint}>
      <button type="button" className={`btn btn-outline btn-sm ${styles.alertBtn}`} onClick={create} disabled={state === 'busy'}>
        <Icon name="bell" size={16} /> {t.fromSearch}
      </button>
      {error && <span className="subtle" role="alert">{error} <Link href={`/${locale}/account/alerts`}>{t.viewAlerts}</Link></span>}
    </div>
  );
}
