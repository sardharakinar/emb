'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate, localName } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { initials, placeText, salaryText } from '@/lib/format';
import { siteName } from '@/lib/api/config';
import { experienceLabel } from '@/components/designers/DesignerCard';
import { ReportButton } from '@/components/report/ReportButton';
import { ContactButtons } from '@/components/contact/ContactButtons';
import type { CandidatesMeta, EmployerApplication, EmployerApplicationStatus } from '@/types/api';
import styles from '../Account.module.scss';

type Filter = '' | EmployerApplicationStatus;

const FILTERS: Filter[] = ['', 'applied', 'viewed', 'shortlisted', 'hired', 'rejected'];
const CHIP: Record<EmployerApplicationStatus, string> = {
  applied: 'chip-featured',
  viewed: 'chip-soft',
  shortlisted: 'chip-approved',
  hired: 'chip-approved',
  rejected: 'chip-closed',
};
const NEXT: { status: EmployerApplicationStatus; key: 'shortlist' | 'reject' | 'hire' }[] = [
  { status: 'shortlisted', key: 'shortlist' },
  { status: 'hired', key: 'hire' },
  { status: 'rejected', key: 'reject' },
];

export function JobApplications() {
  const { id } = useParams<{ id: string }>();
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.candidates;
  const [filter, setFilter] = useState<Filter>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: EmployerApplication[]; meta: CandidatesMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ page: String(page), limit: '10', ...(filter ? { status: filter } : {}) });
    authList<EmployerApplication[]>(`/me/jobs/${id}/applications?${qs}`)
      .then((res) => {
        if (!alive) return;
        setData({ items: res.data, meta: res.meta as CandidatesMeta });
        setError(null);
      })
      .catch((err) => {
        if (alive) setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authList, dict, filter, id, page, version]);

  async function setStatus(app: EmployerApplication, status: EmployerApplicationStatus) {
    setBusy(app.id);
    try {
      const updated = await authRequest<EmployerApplication>(`/me/applications/${app.id}/status`, { method: 'PATCH', body: { status } });
      setData((d) => (d ? { ...d, items: d.items.map((a) => (a.id === app.id ? updated : a)) } : d));
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(null);
    }
  }

  const base = `/${locale}/account`;
  const job = data?.meta.job;
  const counts = data?.meta.counts;

  return (
    <>
      <header className={styles.panel}>
        <Link href={`${base}/jobs`} className="btn-link">{dict.myJobs.back}</Link>
        <h1>{t.title}</h1>
        {job && <p className="muted">{interpolate(t.forJob, { title: job.title })}</p>}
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
              {f ? t.status[f] : dict.applications.all}
              {counts ? ` (${counts[f || 'all']})` : ''}
            </button>
          ))}
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}

      {data && data.items.length === 0 && (
        <div className={styles.panel}>
          <p className="muted">{filter ? t.emptyFilter : t.empty}</p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={styles.list}>
          {data.items.map((app) => {
            const c = app.candidate;
            if (!c) return null;
            const place = placeText(c.area, c.city, locale);
            const experience = c.isFresher ? t.fresher : experienceLabel(c.experienceYears, dict);
            return (
              <article key={app.id} className={styles.candidate}>
                <div className={styles.candidateHead}>
                  {c.photo ? (
                    <img src={c.photo.url} alt="" className={styles.avatarSm} width={56} height={56} loading="lazy" decoding="async" />
                  ) : (
                    <span className={styles.avatarSm} aria-hidden="true">{initials(c.fullName)}</span>
                  )}
                  <div>
                    <h2>{c.fullName}</h2>
                    <p className="subtle">{[experience, place].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className={`chip ${CHIP[app.status]}`}>{t.status[app.status]}</span>
                </div>

                <dl className={styles.facts}>
                  {c.categories.length > 0 && (
                    <>
                      <dt>{t.workType}</dt>
                      <dd>{c.categories.map((cat) => localName(cat.name, locale)).join(', ')}</dd>
                    </>
                  )}
                  {c.expectedSalary && (
                    <>
                      <dt>{t.expects}</dt>
                      <dd>{salaryText(c.expectedSalary, dict, locale)}</dd>
                    </>
                  )}
                  <dt>{t.availability}</dt>
                  <dd>{dict.enums.availability[c.availability as keyof typeof dict.enums.availability] ?? c.availability}</dd>
                  <dt>{t.appliedOn}</dt>
                  <dd>{formatDate(app.appliedAt, locale)}</dd>
                </dl>

                {c.about && <p>{c.about}</p>}
                {app.coverNote && <blockquote className={styles.note}>{interpolate(t.note, { note: app.coverNote })}</blockquote>}

                <div className={styles.candidateActions}>
                  <div className={styles.contactBox}>
                    <ContactButtons
                      endpoint={`/me/applications/${app.id}/contact`}
                      loginNext={`${base}/jobs/${id}/applications`}
                      whatsappText={interpolate(t.whatsappText, { name: c.fullName, job: job?.title ?? '', site: siteName })}
                    />
                  </div>
                  <div className={styles.inlineActions}>
                    {NEXT.filter((n) => n.status !== app.status).map((n) => (
                      <button
                        key={n.status}
                        type="button"
                        className={n.status === 'rejected' ? 'btn-link' : 'btn btn-outline btn-sm'}
                        onClick={() => setStatus(app, n.status)}
                        disabled={busy !== null}
                      >
                        {t[n.key]}
                      </button>
                    ))}
                    <ReportButton targetType="user" targetId={c.id} />
                  </div>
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
