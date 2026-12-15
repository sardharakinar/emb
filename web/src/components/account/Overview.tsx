'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import type { WorkerProfile } from '@/types/api';
import styles from './Account.module.scss';

type Data = { profile: WorkerProfile | null; applications: number; saved: number };

export function Overview() {
  const { locale, dict } = useI18n();
  const { authRequest, authList } = useAuth();
  const t = dict.account;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const profile = await authRequest<WorkerProfile | null>('/me/worker-profile');
        const counts = await Promise.all([
          profile ? authList<unknown[]>('/me/applications?limit=1').then((r) => r.meta.total) : Promise.resolve(0),
          authList<unknown[]>('/me/saved-jobs?limit=1').then((r) => r.meta.total),
        ]);
        if (alive) setData({ profile, applications: counts[0], saved: counts[1] });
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
        <h1>{t.welcomeNew}</h1>
        <h2>{t.noProfileTitle}</h2>
        <p className="muted">{t.noProfileText}</p>
        <Link href={`${base}/profile`} className="btn btn-primary btn-lg">{t.createProfile}</Link>
      </section>
    );
  }

  return (
    <>
      <section className={styles.panel}>
        <h1>{interpolate(t.welcome, { name: profile.fullName })}</h1>
        <p><strong>{interpolate(t.completeness, { percent: profile.completeness.percent })}</strong></p>
        <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profile.completeness.percent}>
          <span style={{ width: `${profile.completeness.percent}%` }} />
        </div>
        {profile.completeness.missing.length > 0 && (
          <>
            <p className="muted">{t.missingTitle}</p>
            <div className="chips">
              {profile.completeness.missing.map((m) => (
                <span key={m} className="chip chip-soft">{t.missing[m as keyof typeof t.missing] ?? m}</span>
              ))}
            </div>
          </>
        )}
        <Link href={`${base}/profile`} className="btn btn-outline">{t.editProfile}</Link>
      </section>

      <div className={styles.stats}>
        <Link href={`${base}/applications`} className={styles.stat}>
          <strong>{data.applications}</strong>
          <span>{t.statApplications}</span>
        </Link>
        <Link href={`${base}/saved`} className={styles.stat}>
          <strong>{data.saved}</strong>
          <span>{t.statSaved}</span>
        </Link>
        <Link href={`${base}/designer`} className={styles.stat}>
          <strong>{profile.designer?.isListed ? t.designerOn : t.designerOff}</strong>
          <span>{t.statDesigner}</span>
        </Link>
      </div>

      <Link href={`/${locale}/jobs`} className="btn btn-primary btn-lg">{t.findJobs}</Link>
    </>
  );
}
