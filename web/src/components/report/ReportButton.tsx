'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { Icon } from '@/components/ui/Icon';
import type { ReportTarget } from '@/types/api';
import styles from './Report.module.scss';

const REASONS = ['asked-for-money', 'fake-job', 'wrong-information', 'abusive', 'spam', 'stolen-photos', 'other'] as const;

type Props = { targetType: ReportTarget; targetId: string; className?: string };

export function ReportButton({ targetType, targetId, className }: Props) {
  const { locale, dict } = useI18n();
  const { status, authRequest } = useAuth();
  const router = useRouter();
  const t = dict.report;
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number] | ''>('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const titleId = `report-${targetType}-${targetId}`;

  if (status !== 'authenticated') {
    return (
      <button
        type="button"
        className={`btn-link ${styles.trigger} ${className ?? ''}`}
        title={t.loginFirst}
        onClick={() => router.push(`/${locale}/login?next=${encodeURIComponent(window.location.pathname)}`)}
      >
        <Icon name="flag" size={16} /> {t.button}
      </button>
    );
  }

  function open() {
    setError(null);
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await authRequest('/reports', { method: 'POST', body: { targetType, targetId, reason, details: details.trim() || undefined } });
      setDone(true);
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(false);
    }
  }

  const needsDetails = reason === 'other' && details.trim().length < 10;
  const target = t.targets[targetType];

  return (
    <>
      <button type="button" className={`btn-link ${styles.trigger} ${className ?? ''}`} onClick={open} aria-haspopup="dialog">
        <Icon name="flag" size={16} /> {t.button}
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClick={(e) => { if (e.target === dialog.current) close(); }}>
        <div className={styles.inner}>
          <div className={styles.head}>
            <h2 id={titleId}>{interpolate(t.title, { target })}</h2>
            <button type="button" className="icon-btn" aria-label={t.cancel} onClick={close}>
              <Icon name="close" size={18} />
            </button>
          </div>
          {done ? (
            <>
              <p className="alert alert-info" role="status">{t.thanks}</p>
              <button type="button" className="btn btn-primary" onClick={close}>{dict.common.close}</button>
            </>
          ) : (
            <form className={styles.form} onSubmit={submit}>
              <p className={styles.safety}><Icon name="shield" size={16} /> {t.safety}</p>
              <fieldset className={styles.reasons}>
                <legend>{t.reason}</legend>
                {REASONS.map((r) => (
                  <label key={r} className="check">
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} required />
                    {t.reasons[r]}
                  </label>
                ))}
              </fieldset>
              <div className={styles.details}>
                <label className="field">
                  {t.details}
                  <textarea className={`input ${styles.textarea}`} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} aria-describedby={`${titleId}-hint`} />
                </label>
                <span id={`${titleId}-hint`} className="subtle">{t.detailsHint}</span>
              </div>
              {error && <p className="alert" role="alert">{error}</p>}
              <div className={styles.actions}>
                <button type="button" className="btn btn-outline" onClick={close}>{t.cancel}</button>
                <button type="submit" className="btn btn-primary" disabled={busy || !reason || needsDetails}>{busy ? t.sending : t.submit}</button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
