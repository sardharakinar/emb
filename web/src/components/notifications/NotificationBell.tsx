'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { interpolate } from '@/lib/i18n/format';
import { Icon } from '@/components/ui/Icon';
import { NOTIFICATIONS_CHANGED } from './notificationText';
import styles from './NotificationBell.module.scss';

const POLL_MS = 2 * 60 * 1000;

export function NotificationBell() {
  const { locale, dict } = useI18n();
  const { status, authRequest } = useAuth();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      authRequest<{ unread: number }>('/me/notifications/unread-count')
        .then((data) => {
          if (alive) setUnread(data.unread);
        })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener('focus', load);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [status, authRequest, pathname]);

  if (status !== 'authenticated') return null;
  const shown = unread > 0 ? unread : 0;
  const label = shown ? `${dict.nav.notifications} (${interpolate(dict.nav.unreadCount, { count: shown })})` : dict.nav.notifications;

  return (
    <Link href={`/${locale}/account/notifications`} className={`icon-btn ${styles.bell}`} aria-label={label} title={label}>
      <Icon name="bell" size={20} />
      {shown > 0 && <span className={styles.badge} aria-hidden="true">{shown > 99 ? '99+' : shown}</span>}
    </Link>
  );
}
