'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { ApiError } from '@/lib/api/errors';
import { JobCard } from '@/components/jobs/JobCard';
import type { Application, ApplicationStatus, ListMeta } from '@/types/api';
import styles from './Account.module.scss';

const FILTERS: (ApplicationStatus | '')[] = ['', 'applied', 'viewed', 'shortlisted', 'hired', 'rejected', 'withdrawn'];
const CHIP: Record<ApplicationStatus, string> = {
  applied: 'chip-soft',
  viewed: 'chip-soft',
  shortlisted: 'chip-featured',
  hired: 'chip-approved',
  rejected: 'chip-closed',
  withdrawn: 'chip-closed',
};

export function ApplicationsList() {
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.applications;
  const [filter, setFilter] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: Application[]; meta: ListMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ page: String(page), limit: '10', ...(filter ? { status: filter } : {}) });
    authList<Application[]>(`/me/applications?${qs}`)
      .then((res) => {
        if (!alive) return;
        setData({ items: res.data, meta: res.meta });
        setError(null);
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && err.code === 'PROFILE_REQUIRED') setNoProfile(true);
        else setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authList, dict, filter, page, version]);

  async function withdraw(id: string) {
    if (!window.confirm(t.withdrawConfirm)) return;
    setBusy(id);
    try {
      await authRequest(`/me/applications/${id}`, { method: 'DELETE' });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(null);
    }
  }

  if (noProfile) {
    return (
      <section className={styles.panel}>
        <h1>{t.title}</h1>
        <p>{t.empty}</p>
        <Link href={`/${locale}/account/profile`} className="btn btn-primary">{dict.account.createProfile}</Link>
      </section>
    );
  }

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
        <div className={styles.tabs} role="group" aria-label={t.title}>
          {FILTERS.map((f) => (
            <button
              key={f || 'all'}
              type="button"
              className={styles.tab}
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f);
                setPage(1);
                setData(null);
              }}
            >
              {f ? t.status[f] : t.all}
            </button>
          ))}
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}

      {data && data.items.length === 0 && (
        <div className={styles.panel}>
          <p className="muted">{filter ? t.emptyFilter : t.empty}</p>
          <Link href={`/${locale}/jobs`} className="btn btn-primary">{dict.account.findJobs}</Link>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={styles.list}>
          {data.items.map((a) => (
            <div key={a.id} className={styles.item}>
              {a.job ? <JobCard job={a.job} locale={locale} dict={dict} /> : <p className={styles.removed}>{t.jobRemoved}</p>}
              <div className={styles.itemMeta}>
                <span className={`chip ${CHIP[a.status]}`}>{t.status[a.status]}</span>
                <span className="subtle">{interpolate(t.appliedOn, { date: formatDate(a.appliedAt, locale) })}</span>
                {a.coverNote && <span className="subtle">{interpolate(t.yourNote, { note: a.coverNote })}</span>}
                {a.canWithdraw && (
                  <button type="button" className="btn-link" onClick={() => withdraw(a.id)} disabled={busy !== null}>{t.withdraw}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {data && data.meta.totalPages > 1 && (
        <div className={styles.actions}>
          <button type="button" className="btn btn-outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{dict.pagination.previous}</button>
          <span className="subtle">{interpolate(dict.pagination.pageOf, { page, total: data.meta.totalPages })}</span>
          <button type="button" className="btn btn-outline" disabled={page >= data.meta.totalPages} onClick={() => setPage((p) => p + 1)}>{dict.pagination.next}</button>
        </div>
      )}
    </>
  );
}
