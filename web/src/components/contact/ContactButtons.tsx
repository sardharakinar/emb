'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { ApiError } from '@/lib/api/errors';
import { interpolate } from '@/lib/i18n/format';
import { digitsOnly } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import styles from './ContactButtons.module.scss';

type Props = {
  endpoint: string;
  loginNext: string;
  whatsappText: string;
  showWhatsapp?: boolean;
  disabled?: boolean;
};

type ContactData = { phone: string; whatsapp: string | null };

export function ContactButtons({ endpoint, loginNext, whatsappText, showWhatsapp = true, disabled = false }: Props) {
  const { locale, dict } = useI18n();
  const { status, authRequest } = useAuth();
  const [busy, setBusy] = useState<'call' | 'whatsapp' | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (status !== 'authenticated') {
    return (
      <div className={styles.wrap}>
        <Link
          href={`/${locale}/login?next=${encodeURIComponent(loginNext)}`}
          className="btn btn-primary btn-lg btn-block"
          aria-disabled={status === 'loading' || disabled}
        >
          <Icon name="phone" /> {dict.contact.loginToContact}
        </Link>
        <p className="subtle">{dict.contact.loginNote}</p>
      </div>
    );
  }

  async function open(channel: 'call' | 'whatsapp') {
    setError(null);
    setBusy(channel);
    const popup = channel === 'whatsapp' ? window.open('', '_blank') : null;
    try {
      const data = await authRequest<ContactData>(`${endpoint}?channel=${channel}`);
      setPhone(data.phone);
      if (channel === 'whatsapp') {
        const url = `https://wa.me/${digitsOnly(data.whatsapp || data.phone)}?text=${encodeURIComponent(whatsappText)}`;
        if (popup) popup.location.href = url;
        else window.location.href = url;
      } else {
        window.location.href = `tel:${data.phone}`;
      }
    } catch (err) {
      popup?.close();
      const code = err instanceof ApiError ? err.code : '';
      setError(code === 'CONTACT_LIMIT' ? dict.contact.limit : code === 'JOB_CLOSED' ? dict.contact.closed : dict.contact.failed);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.wrap}>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => open('call')} disabled={disabled || busy !== null}>
        <Icon name="phone" /> {dict.contact.call}
      </button>
      {showWhatsapp && (
        <button type="button" className="btn btn-whatsapp btn-lg btn-block" onClick={() => open('whatsapp')} disabled={disabled || busy !== null}>
          <Icon name="whatsapp" /> {dict.contact.whatsapp}
        </button>
      )}
      {phone && <p className={styles.phone}>{interpolate(dict.contact.numberShown, { phone })}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
    </div>
  );
}
