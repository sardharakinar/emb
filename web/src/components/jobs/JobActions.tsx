'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { ApiError } from '@/lib/api/errors';
import type { JobState } from '@/types/api';
import styles from './JobActions.module.scss';

export function JobActions({ jobId, jobPath, isOpen }: { jobId: string; jobPath: string; isOpen: boolean }) {
  const { locale, dict } = useI18n();
  const { status, user, authRequest } = useAuth();
  const t = dict.apply;
  const [state, setState] = useState<JobState | null>(null);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isWorker = status === 'authenticated' && user?.role === 'worker';

  useEffect(() => {
    if (!isWorker) return;
    authRequest<JobState>(`/me/job-state/${jobId}`).then(setState).catch(() => {});
  }, [isWorker, authRequest, jobId]);

  if (status === 'loading' || (status === 'authenticated' && user?.role !== 'worker')) return null;

  if (status === 'anonymous') {
    if (!isOpen) return null;
    return (
      <Link href={`/${locale}/login?next=${encodeURIComponent(jobPath)}`} className="btn btn-accent btn-lg btn-block">
        {t.loginToApply}
      </Link>
    );
  }

  if (!state) return <div className={`skeleton ${styles.skeleton}`} />;

  async function toggleSave() {
    if (!state) return;
    setBusy(true);
    try {
      await authRequest(`/me/saved-jobs/${jobId}`, { method: state.saved ? 'DELETE' : 'PUT' });
      setState({ ...state, saved: !state.saved });
    } catch (err) {
      setMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!state) return;
    setBusy(true);
    setMessage(null);
    try {
      const application = await authRequest<{ id: string; status: 'applied'; appliedAt: string }>(`/jobs/${jobId}/apply`, {
        method: 'POST',
        body: { coverNote: note.trim() || null },
      });
      setState({ ...state, application });
      setWriting(false);
      setMessage({ ok: true, text: t.success });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PROFILE_REQUIRED') setState({ ...state, hasProfile: false });
      setMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(false);
    }
  }

  const active = state.application && state.application.status !== 'withdrawn' ? state.application : null;

  return (
    <div className={styles.box}>
      {active ? (
        <div className={styles.applied}>
          <strong>{interpolate(t.applied, { date: formatDate(active.appliedAt, locale) })}</strong>
          <span>{interpolate(t.status, { status: dict.applications.status[active.status] })}</span>
          <Link href={`/${locale}/account/applications`}>{t.viewApplications} →</Link>
        </div>
      ) : !isOpen ? null : !state.hasProfile ? (
        <Link href={`/${locale}/account/profile?next=${encodeURIComponent(jobPath)}`} className="btn btn-accent btn-lg btn-block">
          {t.createProfile}
        </Link>
      ) : writing ? (
        <div className={styles.note}>
          <label className="field">
            {t.note}
            <textarea className={`input ${styles.textarea}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t.notePlaceholder} autoFocus />
          </label>
          <button type="button" className="btn btn-accent btn-lg btn-block" onClick={apply} disabled={busy}>{t.send}</button>
          <button type="button" className="btn-link" onClick={() => setWriting(false)} disabled={busy}>{t.cancel}</button>
        </div>
      ) : (
        <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => setWriting(true)}>{t.apply}</button>
      )}

      <button type="button" className="btn btn-outline btn-block" onClick={toggleSave} disabled={busy} aria-pressed={state.saved}>
        {state.saved ? `✓ ${t.saved}` : t.save}
      </button>
      {message && <p className={message.ok ? styles.ok : 'alert'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
    </div>
  );
}
