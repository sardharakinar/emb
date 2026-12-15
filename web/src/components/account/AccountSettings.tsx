'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { errorText } from '@/lib/errors';
import type { MeResponse, NotifyChannels } from '@/types/api';
import styles from './Account.module.scss';

const CHANNELS = ['whatsapp', 'sms'] as const;

export function AccountSettings() {
  const { locale, dict } = useI18n();
  const { user, authRequest } = useAuth();
  const t = dict.settings;
  const [prefs, setPrefs] = useState<NotifyChannels | null>(null);
  const [available, setAvailable] = useState<NotifyChannels | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    let alive = true;
    authRequest<MeResponse>('/auth/me')
      .then((me) => {
        if (!alive) return;
        setPrefs(me.user.notifyBy ?? { whatsapp: false, sms: false });
        setAvailable(me.notifyChannels);
      })
      .catch((err) => {
        if (alive) setError(errorText(err, dict));
      });
    return () => {
      alive = false;
    };
  }, [authRequest, dict]);

  async function toggle(channel: (typeof CHANNELS)[number], on: boolean) {
    const before = prefs;
    setPrefs((p) => (p ? { ...p, [channel]: on } : p));
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      const { user: next } = await authRequest<{ user: MeResponse['user'] }>('/auth/me', { method: 'PATCH', body: { notifyBy: { [channel]: on } } });
      if (next.notifyBy) setPrefs(next.notifyBy);
      setSaved(true);
    } catch (err) {
      setPrefs(before);
      setError(errorText(err, dict));
    } finally {
      setBusy(false);
    }
  }

  async function remove(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authRequest('/me/account/delete', { method: 'POST', body: { confirm } });
      window.location.replace(`/${locale}/login?deleted=1`);
    } catch (err) {
      setError(errorText(err, dict));
      setBusy(false);
    }
  }

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}

      <section className={styles.section} aria-labelledby="notify-title">
        <h2 id="notify-title">{t.notifyTitle}</h2>
        <p className="muted">{t.notifyIntro}</p>
        {!prefs || !available ? (
          <div className={`skeleton ${styles.navSkeleton}`} />
        ) : (
          <div>
            {CHANNELS.map((channel) => (
              <label key={channel} className={`check ${styles.toggleRow}`}>
                <span>
                  {t[channel]}
                  {!available[channel] && <span className="subtle"> · {t.unavailable}</span>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={available[channel] && prefs[channel]}
                  disabled={busy || !available[channel]}
                  onChange={(e) => toggle(channel, e.target.checked)}
                />
              </label>
            ))}
          </div>
        )}
        {saved && <p className={styles.success} role="status">{t.saved}</p>}
      </section>

      <section className={styles.danger} aria-labelledby="delete-title">
        <h2 id="delete-title">{t.deleteTitle}</h2>
        <p>{t.deleteText}</p>
        <ul>
          <li>{user?.role === 'employer' ? t.deleteEmployer : t.deleteWorker}</li>
        </ul>
        <form className={styles.form} onSubmit={remove}>
          <label className="field">
            {t.confirmLabel}
            <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" spellCheck={false} maxLength={10} />
          </label>
          <button type="submit" className={`btn ${styles.btnDanger}`} disabled={busy || confirm !== 'DELETE'}>
            {busy ? t.deleting : t.deleteButton}
          </button>
        </form>
      </section>
    </>
  );
}
