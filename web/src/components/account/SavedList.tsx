'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { JobCard } from '@/components/jobs/JobCard';
import type { ListMeta, SavedItem } from '@/types/api';
import styles from './Account.module.scss';

export function SavedList() {
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.saved;
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: SavedItem[]; meta: ListMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    authList<SavedItem[]>(`/me/saved-jobs?page=${page}&limit=10`)
      .then((res) => {
        if (!alive) return;
        setData({ items: res.data, meta: res.meta });
        setError(null);
      })
      .catch((err) => {
        if (alive) setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authList, dict, page, version]);

  async function remove(jobId: string) {
    setBusy(jobId);
    try {
      await authRequest(`/me/saved-jobs/${jobId}`, { method: 'DELETE' });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}
      {data && data.items.length === 0 && (
        <div className={styles.panel}>
          <p className="muted">{t.empty}</p>
          <Link href={`/${locale}/jobs`} className="btn btn-primary">{dict.account.findJobs}</Link>
        </div>
      )}
      {data && data.items.length > 0 && (
        <div className={styles.list}>
          {data.items.map((s) => (
            <div key={s.jobId} className={styles.item}>
              {s.job ? <JobCard job={s.job} locale={locale} dict={dict} /> : <p className={styles.removed}>{t.jobRemoved}</p>}
              <div className={styles.itemMeta}>
                <span className="subtle">{interpolate(t.savedOn, { date: formatDate(s.savedAt, locale) })}</span>
                <button type="button" className="btn-link" onClick={() => remove(s.jobId)} disabled={busy !== null}>{t.remove}</button>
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
