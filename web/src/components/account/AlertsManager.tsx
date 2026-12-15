'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate, localName } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { CityAreaFields } from '@/components/forms/CityAreaFields';
import type { Category, JobAlert, Location } from '@/types/api';
import styles from './Account.module.scss';

const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'] as const;

export function AlertsManager({ categories, cities }: { categories: Category[]; cities: Location[] }) {
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.alerts;
  const [items, setItems] = useState<JobAlert[] | null>(null);
  const [limit, setLimit] = useState(5);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    let alive = true;
    authList<JobAlert[]>('/me/job-alerts')
      .then((res) => {
        if (!alive) return;
        setItems(res.data);
        setLimit(res.meta.limit ?? 5);
      })
      .catch((err) => {
        if (alive) setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authList, dict, version]);

  async function run(action: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      if (done) setMessage(done);
      setVersion((v) => v + 1);
      return true;
    } catch (err) {
      setError(errorText(err, dict));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body: Record<string, string> = {};
    for (const key of ['category', 'city', 'area', 'jobType']) {
      const value = String(form.get(key) || '');
      if (value) body[key] = value;
    }
    if (!body.category && !body.city) {
      setError(t.needOne);
      return;
    }
    const ok = await run(() => authRequest('/me/job-alerts', { method: 'POST', body }), t.created);
    if (ok) setFormKey((k) => k + 1);
  }

  function describe(a: JobAlert) {
    const where = [localName(a.area?.name, locale), localName(a.city?.name, locale)].filter(Boolean).join(', ') || t.everywhere;
    const parts = [a.category ? localName(a.category.name, locale) : t.anyCategory, where];
    if (a.jobType) parts.push(dict.enums.jobType[a.jobType as keyof typeof dict.enums.jobType] ?? a.jobType);
    return parts.join(' · ');
  }

  const full = (items?.length ?? 0) >= limit;

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
        <p className="muted">{t.intro}</p>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {message && <p className="alert alert-info" role="status">{message}</p>}

      <section className={styles.section} aria-labelledby="new-alert">
        <h2 id="new-alert">{t.newTitle}</h2>
        {full ? (
          <p className="muted">{interpolate(t.limit, { limit })}</p>
        ) : (
          <form key={formKey} className={styles.form} onSubmit={create}>
            <div className={styles.grid2}>
              <label className="field">
                {dict.jobs.category}
                <select className="select" name="category" defaultValue="">
                  <option value="">{t.anyCategory}</option>
                  {categories.map((c) => <option key={c.id} value={c.slug}>{localName(c.name, locale)}</option>)}
                </select>
              </label>
              <label className="field">
                {dict.jobs.jobType}
                <select className="select" name="jobType" defaultValue="">
                  <option value="">{t.anyJobType}</option>
                  {JOB_TYPES.map((type) => <option key={type} value={type}>{dict.enums.jobType[type]}</option>)}
                </select>
              </label>
              <CityAreaFields cities={cities} />
            </div>
            <div className={styles.inlineActions}>
              <button type="submit" className="btn btn-primary" disabled={busy}>{t.save}</button>
              <span className="subtle">{interpolate(t.limit, { limit })}</span>
            </div>
          </form>
        )}
      </section>

      {!items && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}
      {items && items.length === 0 && <p className="muted">{t.empty}</p>}
      {items && items.length > 0 && (
        <ul className={styles.list} aria-label={t.title}>
          {items.map((a) => (
            <li key={a.id} className={styles.alertRow}>
              <div className={styles.alertInfo}>
                <strong>{describe(a)}</strong>
                <span className="subtle">
                  <span className={`chip ${a.isActive ? 'chip-approved' : 'chip-closed'}`}>{a.isActive ? t.active : t.paused}</span>{' '}
                  {a.lastNotifiedAt ? interpolate(t.lastSent, { date: formatDate(a.lastNotifiedAt, locale) }) : ''}
                </span>
              </div>
              <div className={styles.inlineActions}>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => authRequest(`/me/job-alerts/${a.id}`, { method: 'PATCH', body: { isActive: !a.isActive } }))}>
                  {a.isActive ? t.pause : t.resume}
                </button>
                <button type="button" className="btn-link" disabled={busy} onClick={() => run(() => authRequest(`/me/job-alerts/${a.id}`, { method: 'DELETE' }))}>
                  {t.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
