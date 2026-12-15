'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useState, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { useAuth } from '@/lib/auth/AuthProvider';
import { LOCALE_COOKIE, localeNames, locales, type Locale } from '@/lib/i18n/config';
import { interpolate } from '@/lib/i18n/format';
import { maskMobile } from '@/lib/format';
import { siteName } from '@/lib/api/config';
import { Icon } from '@/components/ui/Icon';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { LogoMark } from './Logo';
import styles from './Header.module.scss';

export function Header() {
  const { locale, dict } = useI18n();
  const { status, user, logout, authRequest } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const base = `/${locale}`;
  const links = [
    { href: `${base}/jobs`, label: dict.nav.findJobs },
    { href: `${base}/designers`, label: dict.nav.findDesigners },
    { href: user?.role === 'employer' ? `${base}/account/jobs/new` : `${base}/register/employer`, label: dict.nav.postJob },
  ];

  function switchLanguage(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    if (status === 'authenticated') authRequest('/auth/me', { method: 'PATCH', body: { preferredLanguage: next } }).catch(() => {});
    const rest = window.location.pathname.replace(/^\/(en|hi|gu)(?=\/|$)/, '');
    router.push(`/${next}${rest}${window.location.search}`);
  }


  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href={base} className={styles.brand} aria-label={siteName}>
          <LogoMark />
          <span className={styles.brandName}>{siteName}</span>
        </Link>
        <nav aria-label={dict.nav.mainNav} className={styles.nav}>
          {links.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.actions}>
          <select aria-label={dict.nav.language} className={styles.lang} value={locale} onChange={(e) => switchLanguage(e.target.value as Locale)}>
            {locales.map((l) => (
              <option key={l} value={l}>{localeNames[l]}</option>
            ))}
          </select>
          {status === 'authenticated' && user ? (
            <>
              <Suspense fallback={null}>
                <NotificationBell />
              </Suspense>
              <Link href={`${base}/account`} className={`btn btn-link ${styles.desktopOnly}`} title={interpolate(dict.nav.loggedInAs, { mobile: maskMobile(user.mobile) })}>
                <Icon name="user" size={16} /> {dict.nav.myAccount}
              </Link>
              <button type="button" className={`btn btn-outline ${styles.desktopOnly}`} onClick={() => logout()}>
                {dict.nav.logout}
              </button>
            </>
          ) : (
            <>
              <LoginLink base={base} className={`btn btn-outline ${styles.desktopOnly}`}>{dict.nav.login}</LoginLink>
              <Link href={`${base}/register/worker`} className={`btn btn-primary ${styles.desktopOnly}`}>{dict.nav.register}</Link>
            </>
          )}
          <button type="button" className={`icon-btn ${styles.menuBtn}`} aria-expanded={open} aria-controls="mobile-nav" aria-label={dict.common.menu} onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-nav" className={styles.drawer}>
          <nav aria-label={dict.nav.mainNav} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); }}>
            {links.map((l) => (
              <Link key={l.href} href={l.href}>{l.label}</Link>
            ))}
            {status === 'authenticated' && user ? (
              <>
              <Link href={`${base}/account`}>{dict.nav.myAccount}</Link>
              <Link href={`${base}/account/notifications`}>{dict.nav.notifications}</Link>
              <button type="button" className="btn-link" onClick={() => logout()}>
                {dict.nav.logout} ({maskMobile(user.mobile)})
              </button>
              </>
            ) : (
              <>
                <LoginLink base={base}>{dict.nav.login}</LoginLink>
                <Link href={`${base}/register/worker`}>{dict.nav.register}</Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function CurrentLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const pathname = usePathname();
  return <Link href={href} className={className} aria-current={pathname.startsWith(href) ? 'page' : undefined}>{children}</Link>;
}

function NavLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Suspense fallback={<Link href={href} className={className}>{children}</Link>}>
      <CurrentLink href={href} className={className}>{children}</CurrentLink>
    </Suspense>
  );
}

function LoginLinkWithNext({ base, className, children }: { base: string; className?: string; children: ReactNode }) {
  const pathname = usePathname();
  const next = pathname.startsWith(`${base}/login`) || pathname.startsWith(`${base}/register`) ? '' : `?next=${encodeURIComponent(pathname)}`;
  return <Link href={`${base}/login${next}`} className={className}>{children}</Link>;
}

function LoginLink({ base, className, children }: { base: string; className?: string; children: ReactNode }) {
  return (
    <Suspense fallback={<Link href={`${base}/login`} className={className}>{children}</Link>}>
      <LoginLinkWithNext base={base} className={className}>{children}</LoginLinkWithNext>
    </Suspense>
  );
}
