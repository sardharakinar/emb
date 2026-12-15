'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import type { EmployerProfile, MyJob, MyJobsMeta } from '@/types/api';
import styles from '../Account.module.scss';

type Data = { profile: EmployerProfile | null; active: number; fresh: number };

export function EmployerOverview() {
  const { locale, dict } = useI18n();
  const { authRequest, authList } = useAuth();
  const t = dict.employer;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const profile = await authRequest<EmployerProfile | null>('/me/employer-profile');
        let active = 0;
        let fresh = 0;
        if (profile) {
          const jobs = await authList<MyJob[]>('/me/jobs?status=active&limit=50');
          const meta = jobs.meta as MyJobsMeta;
          active = meta.counts.active;
          fresh = jobs.data.reduce((sum, j) => sum + j.counts.newApplications, 0);
        }
        if (alive) setData({ profile, active, fresh });
      } catch (err) {
        if (alive) setError(errorText(err, dict));
      }
    })();
    return () => {
      alive = false;
    };
  }, [authRequest, authList, dict]);

  if (error) return <p className="alert">{error}</p>;
  if (!data) return <div className={`skeleton ${styles.bodySkeleton}`} />;

  const base = `/${locale}/account`;
  const { profile } = data;

  if (!profile) {
    return (
      <section className={styles.panel}>
        <h1>{dict.account.welcomeNew}</h1>
        <h2>{t.noCompanyTitle}</h2>
        <p className="muted">{t.noCompanyText}</p>
        <Link href={`${base}/company`} className="btn btn-primary btn-lg">{t.createCompany}</Link>
      </section>
    );
  }

  const missing = t.companyMissing as Record<string, string>;

  return (
    <>
      <section className={styles.panel}>
        <h1>{interpolate(dict.account.welcome, { name: profile.companyName })}</h1>
        <p><strong>{interpolate(t.companyCompleteness, { percent: profile.completeness.percent })}</strong></p>
        <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profile.completeness.percent}>
          <span style={{ width: `${profile.completeness.percent}%` }} />
        </div>
        {profile.completeness.missing.length > 0 && (
          <>
            <p className="muted">{t.companyMissingTitle}</p>
            <div className="chips">
              {profile.completeness.missing.map((m) => (
                <span key={m} className="chip chip-soft">{missing[m] ?? m}</span>
              ))}
            </div>
          </>
        )}
        <Link href={`${base}/company`} className="btn btn-outline">{t.editCompany}</Link>
      </section>

      <div className={styles.stats}>
        <Link href={`${base}/jobs?status=active`} className={styles.stat}>
          <strong>{data.active}</strong>
          <span>{t.statActive}</span>
        </Link>
        <Link href={`${base}/jobs`} className={styles.stat}>
          <strong>{data.fresh}</strong>
          <span>{t.statNew}</span>
        </Link>
        <Link href={`${base}/company#verification`} className={styles.stat}>
          <strong>{t.verification[profile.verification.status]}</strong>
          <span>{t.statVerification}</span>
        </Link>
      </div>

      <Link href={`${base}/jobs/new`} className="btn btn-primary btn-lg">{dict.nav.postJob}</Link>
    </>
  );
}
