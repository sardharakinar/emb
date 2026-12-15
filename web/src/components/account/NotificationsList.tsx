'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { NOTIFICATIONS_CHANGED, notificationText } from '@/components/notifications/notificationText';
import type { AppNotification, ListMeta } from '@/types/api';
import styles from './Account.module.scss';

export function NotificationsList() {
  const { locale, dict } = useI18n();
  const { authList, authRequest } = useAuth();
  const t = dict.notifications;
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<{ items: AppNotification[]; meta: ListMeta } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    authList<AppNotification[]>(`/me/notifications?page=${page}&limit=20${unreadOnly ? '&unread=true' : ''}`)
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
  }, [authList, dict, page, unreadOnly, version]);

  async function markRead(body: { ids: string[] } | { all: true }) {
    setBusy(true);
    try {
      await authRequest('/me/notifications/read', { method: 'PATCH', body });
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      setVersion((v) => v + 1);
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(false);
    }
  }

  function show(next: boolean) {
    setUnreadOnly(next);
    setPage(1);
  }

  const unread = data?.meta.unread ?? 0;

  return (
    <>
      <header className={styles.panel}>
        <div className={styles.headRow}>
          <h1>{t.title}</h1>
          {unread > 0 && (
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => markRead({ all: true })}>
              {t.markAllRead}
            </button>
          )}
        </div>
        <div className={styles.tabs}>
          <button type="button" className={styles.tab} aria-pressed={!unreadOnly} onClick={() => show(false)}>{t.all}</button>
          <button type="button" className={styles.tab} aria-pressed={unreadOnly} onClick={() => show(true)}>
            {t.unread}{unread > 0 ? ` (${unread})` : ''}
          </button>
        </div>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
      {!data && !error && <div className={`skeleton ${styles.bodySkeleton}`} />}
      {data && data.items.length === 0 && (
        <div className={styles.panel}>
          <p className="muted">{unreadOnly ? t.emptyUnread : t.empty}</p>
        </div>
      )}
      {data && data.items.length > 0 && (
        <ul className={styles.list} aria-label={t.title}>
          {data.items.map((n) => (
            <li key={n.id} className={`${styles.notice} ${n.read ? '' : styles.noticeUnread}`}>
              <div className={styles.noticeText}>
                {!n.read && <span className="chip chip-soft">{t.new}</span>}
                <p>{notificationText(n, dict, locale)}</p>
                <span className="subtle">{formatDate(n.createdAt, locale)}</span>
              </div>
              <div className={styles.noticeActions}>
                {n.link && (
                  <Link href={`/${locale}${n.link}`} className="btn btn-outline btn-sm" onClick={() => { if (!n.read) markRead({ ids: [n.id] }); }}>
                    {t.open}
                  </Link>
                )}
                {!n.read && (
                  <button type="button" className="btn-link" disabled={busy} onClick={() => markRead({ ids: [n.id] })}>{t.markRead}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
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
