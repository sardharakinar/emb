'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/I18nProvider';

export default function NotFound() {
  const { locale, dict } = useI18n();
  return (
    <div className="page" style={{ textAlign: 'center' }}>
      <h1>{dict.common.notFoundTitle}</h1>
      <p className="muted" style={{ margin: '12px 0 24px' }}>{dict.common.notFoundText}</p>
      <Link href={`/${locale}`} className="btn btn-primary">{dict.common.goHome}</Link>
    </div>
  );
}
