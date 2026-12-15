'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { ApiError } from '@/lib/api/errors';
import { interpolate } from '@/lib/i18n/format';
import { maskMobile } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import styles from './OtpForm.module.scss';

type Role = 'worker' | 'employer';
type Step = 'phone' | 'otp' | 'role';

type Props = { title: string; text: string; presetRole?: Role; next?: string };

export function OtpForm({ title, text, presetRole, next }: Props) {
  const { locale, dict } = useI18n();
  const { status, user, requestOtp, verifyOtp } = useAuth();
  const router = useRouter();
  const t = dict.auth;

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [mobile, setMobile] = useState('');
  const [maskedMobile, setMaskedMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState<Role | ''>(presetRole ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(0);

  const target = next && next.startsWith(`/${locale}/`) && !next.startsWith('//') ? next : `/${locale}`;
  const waitSec = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (!resendAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [resendAt]);

  function explain(err: unknown) {
    if (!(err instanceof ApiError)) return t.errors.NETWORK;
    const details = (err.details || {}) as { attemptsLeft?: number; retryAfterSec?: number };
    const template = (t.errors as Record<string, string>)[err.code] ?? t.errors.default;
    return interpolate(template, { left: details.attemptsLeft ?? 0, sec: details.retryAfterSec ?? 60 });
  }

  async function sendOtp() {
    setBusy(true);
    setError(null);
    try {
      const typed = phone.trim();
      const data = await requestOtp(typed);
      setMobile(typed);
      setMaskedMobile(data.mobile);
      setDevOtp(data.devOtp ?? null);
      setResendAt(Date.now() + data.resendInSec * 1000);
      setNow(Date.now());
      setOtp('');
      setStep('otp');
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(chosenRole?: Role) {
    setBusy(true);
    setError(null);
    try {
      const result = await verifyOtp({ mobile, otp, role: chosenRole || presetRole, preferredLanguage: locale });
      const firstStop = result.isNewUser && target === `/${locale}` ? `/${locale}/account/${result.user.role === 'worker' ? 'profile' : 'company'}` : target;
      router.replace(firstStop);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ROLE_REQUIRED') {
        setStep('role');
      } else {
        setError(explain(err));
      }
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (step === 'phone') sendOtp();
    else if (step === 'otp') verify();
    else if (role) verify(role);
  }

  if (status === 'authenticated' && user && !busy) {
    return (
      <div className={`card ${styles.card}`}>
        <p>{interpolate(t.alreadyIn, { mobile: maskMobile(user.mobile) })}</p>
        <Link href={target} className="btn btn-primary btn-block">{t.continueBrowsing}</Link>
      </div>
    );
  }

  const stepNo = step === 'phone' ? 1 : step === 'otp' ? 2 : 3;

  return (
    <form className={`card ${styles.card}`} onSubmit={onSubmit} noValidate>
      <p className="subtle">{interpolate(t.steps, { step: stepNo, total: 3 })}</p>

      {step === 'phone' && (
        <>
          <h1 className={styles.title}>{title}</h1>
          <p className="muted">{text}</p>
          <label className="field">
            {t.mobileLabel}
            <div className={styles.phoneRow}>
              <span className={styles.prefix}>+91</span>
              <input
                className="input"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))}
                aria-describedby="mobile-hint"
                required
                autoFocus
              />
            </div>
            <span id="mobile-hint" className="subtle">{t.mobileHint}</span>
          </label>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || phone.replace(/\D/g, '').length < 10}>
            {t.sendOtp}
          </button>
        </>
      )}

      {step === 'otp' && (
        <>
          <h1 className={styles.title}>{t.otpTitle}</h1>
          <p className="muted">{interpolate(t.otpText, { mobile: maskedMobile })}</p>
          {devOtp && <p className="alert alert-info">{interpolate(t.devOtp, { code: devOtp })}</p>}
          <label className="field">
            {t.otpLabel}
            <input
              className={`input ${styles.otp}`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              required
              autoFocus
            />
          </label>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || otp.length !== 6}>{t.verify}</button>
          <div className={styles.links}>
            <button type="button" className="btn-link" onClick={() => { setStep('phone'); setError(null); }}>{t.changeNumber}</button>
            <button type="button" className="btn-link" onClick={sendOtp} disabled={busy || waitSec > 0}>
              {waitSec > 0 ? interpolate(t.resendIn, { sec: waitSec }) : t.resend}
            </button>
          </div>
        </>
      )}

      {step === 'role' && (
        <>
          <h1 className={styles.title}>{t.roleTitle}</h1>
          <p className="muted">{t.roleText}</p>
          <div className={styles.roles} role="radiogroup">
            {([['worker', t.roleWorker, t.roleWorkerText], ['employer', t.roleEmployer, t.roleEmployerText]] as const).map(([value, label, hint]) => (
              <label key={value} className={`${styles.role} ${role === value ? styles.roleOn : ''}`}>
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
                <Icon name={value === 'worker' ? 'user' : 'shield'} size={22} />
                <span>
                  <strong>{label}</strong>
                  <span className="subtle">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || !role}>{t.continue}</button>
        </>
      )}

      {error && <p className="alert" role="alert">{error}</p>}

      <p className="subtle">
        {t.agree.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
          part === '{terms}' ? <Link key={i} href={`/${locale}/terms`}>{t.termsLink}</Link>
          : part === '{privacy}' ? <Link key={i} href={`/${locale}/privacy`}>{t.privacyLink}</Link>
          : part,
        )}
      </p>
    </form>
  );
}
