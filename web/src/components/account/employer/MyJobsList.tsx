'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { ApiError } from '@/lib/api/errors';
import { placeText, salaryText } from '@/lib/format';
import type { MyJob, MyJobStatus, MyJobsMeta } from '@/types/api';
import { takeFlash } from './flash';
import styles from '../Account.module.scss';

type Filter = '' | 'active' | MyJobStatus;

const FILTERS: Filter[] = ['', 'active', 'draft', 'pending', 'approved', 'rejected', 'expired', 'closed'];
const CHIP: Record<MyJobStatus, string> = {
  draft: 'chip-soft',
  pending: 'chip-featured',
  approved: 'chip-approved',
  rejected: 'chip-closed',
  expired: 'chip-closed',
  closed: 'chip-closed',
};

function initialFilter(): Filter {
  if (typeof window === 'undefined') return '';
  const value = new URLSearchParams(window.location.search).get('status') ?? '';
  return (FILTERS as string[]).includes(value) ? (value as Filter) : '';
}

export function MyJobsList() {
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.myJobs;
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: MyJob[]; meta: MyJobsMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [noCompany, setNoCompany] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ page: String(page), limit: '10', ...(filter ? { status: filter } : {}) });
    authList<MyJob[]>(`/me/jobs?${qs}`)
      .then((res) => {
        if (!alive) return;
        setData({ items: res.data, meta: res.meta as MyJobsMeta });
        setError(null);
        const flash = takeFlash();
        if (flash) setNotice({ ok: true, text: flash });
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && err.code === 'PROFILE_REQUIRED') setNoCompany(true);
        else setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authList, dict, filter, page, version]);

  async function act(job: MyJob, action: 'submit' | 'close' | 'renew' | 'delete') {
    if (action === 'close' && !window.confirm(t.closeConfirm)) return;
    if (action === 'delete' && !window.confirm(t.deleteConfirm)) return;
    setBusy(job.id);
    setNotice(null);
    try {
      if (action === 'delete') {
        await authRequest(`/me/jobs/${job.id}`, { method: 'DELETE' });
        setNotice({ ok: true, text: t.deleted });
      } else {
        const updated = await authRequest<MyJob>(`/me/jobs/${job.id}/${action}`, { method: 'POST' });
        const text = action === 'close' ? t.closedDone : updated.status === 'approved' ? (action === 'renew' ? t.renewed : dict.jobForm.publishedNow) : dict.jobForm.submitted;
        setNotice({ ok: true, text });
      }
      setVersion((v) => v + 1);
    } catch (err) {
      setNotice({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(null);
    }
  }

  const base = `/${locale}/account`;

  if (noCompany) {
    return (
      <section className={styles.panel}>
        <h1>{t.title}</h1>
        <p>{dict.employer.noCompanyText}</p>
        <Link href={`${base}/company`} className="btn btn-primary">{dict.employer.createCompany}</Link>
      </section>
    );
  }

  const counts = data?.meta.counts;

  return (
    <>
      <header className={styles.panel}>
        <div className={styles.headRow}>
          <h1>{t.title}</h1>
          <Link href={`${base}/jobs/new`} className="btn btn-primary">{dict.nav.postJob}</Link>
        </div>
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
              {t.filters[f || 'all']}
              {counts ? ` (${counts[f || 'all']})` : ''}
            </button>
          ))}
        </div>
      </header>

      {notice && <p className={notice.ok ? `alert alert-info` : 'alert'} role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}

      {data && data.items.length === 0 && (
        <div className={styles.panel}>
          <p className="muted">{filter ? t.emptyFilter : t.empty}</p>
          {!filter && <Link href={`${base}/jobs/new`} className="btn btn-primary">{dict.nav.postJob}</Link>}
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={styles.list}>
          {data.items.map((job) => {
            const place = placeText(job.area, job.city, locale);
            const live = job.status === 'approved';
            return (
              <article key={job.id} className={styles.jobRow}>
                <div className={styles.jobHead}>
                  <h2>{live ? <Link href={`/${locale}/job/${job.slug}`}>{job.title}</Link> : job.title}</h2>
                  <span className={`chip ${CHIP[job.status]}`}>{t.status[job.status]}</span>
                </div>
                <p className="subtle">
                  {[place, salaryText(job.salary, dict, locale), dict.enums.jobType[job.jobType as keyof typeof dict.enums.jobType]].filter(Boolean).join(' · ')}
                </p>
                <p className={styles.jobStats}>
                  <span>{job.counts.views === 1 ? t.viewOne : interpolate(t.views, { count: job.counts.views })}</span>
                  <Link href={`${base}/jobs/${job.id}/applications`}>
                    {job.counts.applications === 1 ? t.applicationOne : interpolate(t.applications, { count: job.counts.applications })}
                    {job.counts.newApplications > 0 && <strong className={styles.newBadge}>{interpolate(t.newCount, { count: job.counts.newApplications })}</strong>}
                  </Link>
                  {live && job.expiresAt && <span>{interpolate(t.endsOn, { date: formatDate(job.expiresAt, locale) })}</span>}
                  {(job.status === 'expired' || job.status === 'closed') && job.expiresAt && (
                    <span>{interpolate(t.endedOn, { date: formatDate(job.closedAt || job.expiresAt, locale) })}</span>
                  )}
                  {(job.status === 'draft' || job.status === 'pending') && <span>{interpolate(t.updatedOn, { date: formatDate(job.updatedAt, locale) })}</span>}
                </p>
                {job.status === 'rejected' && job.rejectionReason && <p className="alert">{interpolate(t.reason, { reason: job.rejectionReason })}</p>}
                {job.status === 'pending' && <p className="subtle">{t.pendingNote}</p>}
                <div className={styles.inlineActions}>
                  {job.canEdit && <Link href={`${base}/jobs/${job.id}/edit`} className="btn btn-outline btn-sm">{t.edit}</Link>}
                  {job.canSubmit && <button type="button" className="btn btn-primary btn-sm" onClick={() => act(job, 'submit')} disabled={busy !== null}>{t.submit}</button>}
                  {job.canRenew && job.status !== 'approved' && <button type="button" className="btn btn-primary btn-sm" onClick={() => act(job, 'renew')} disabled={busy !== null}>{t.renew}</button>}
                  {job.canRenew && job.status === 'approved' && <button type="button" className="btn-link" onClick={() => act(job, 'renew')} disabled={busy !== null}>{t.extend}</button>}
                  {job.canClose && <button type="button" className="btn-link" onClick={() => act(job, 'close')} disabled={busy !== null}>{t.close}</button>}
                  <button type="button" className="btn-link" onClick={() => act(job, 'delete')} disabled={busy !== null}>{t.delete}</button>
                </div>
              </article>
            );
          })}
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
