'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { SessionUser } from '@/types/api';
import styles from './Account.module.scss';

type Role = SessionUser['role'];

export type AccountSection = 'overview' | 'profile' | 'designer' | 'applications' | 'saved' | 'alerts' | 'company' | 'jobs' | 'postJob' | 'notifications' | 'settings';

const SECTIONS: Record<Role, { key: AccountSection; path: string }[]> = {
  worker: [
    { key: 'overview', path: '' },
    { key: 'profile', path: '/profile' },
    { key: 'designer', path: '/designer' },
    { key: 'applications', path: '/applications' },
    { key: 'saved', path: '/saved' },
    { key: 'alerts', path: '/alerts' },
    { key: 'notifications', path: '/notifications' },
    { key: 'settings', path: '/settings' },
  ],
  employer: [
    { key: 'overview', path: '' },
    { key: 'company', path: '/company' },
    { key: 'jobs', path: '/jobs' },
    { key: 'postJob', path: '/jobs/new' },
    { key: 'notifications', path: '/notifications' },
    { key: 'settings', path: '/settings' },
  ],
};

export function AccountShell({ section, role, children }: { section: AccountSection; role?: Role; children: ReactNode }) {
  const { locale, dict } = useI18n();
  const { status, user } = useAuth();
  const router = useRouter();
  const base = `/${locale}/account`;

  useEffect(() => {
    if (status === 'anonymous') {
      router.replace(`/${locale}/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
  }, [status, router, locale]);

  if (status !== 'authenticated' || !user) {
    return (
      <div className={styles.layout} aria-busy="true">
        <div className={`skeleton ${styles.navSkeleton}`} />
        <div className={`skeleton ${styles.bodySkeleton}`} />
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <nav className={styles.nav} aria-label={dict.account.title}>
        {SECTIONS[user.role].map((s) => (
          <Link key={s.key} href={`${base}${s.path}`} aria-current={s.key === section ? 'page' : undefined}>
            {dict.account.nav[s.key]}
          </Link>
        ))}
      </nav>
      <div className={styles.body}>
        {role && role !== user.role ? (
          <section className={styles.panel}>
            <p>{dict.account.wrongRole[role]}</p>
            <Link href={base} className="btn btn-outline">{dict.account.backToAccount}</Link>
          </section>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
