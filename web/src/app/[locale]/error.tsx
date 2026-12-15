'use client';

import { useI18n } from '@/lib/i18n/I18nProvider';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { dict } = useI18n();
  return (
    <div className="page" style={{ textAlign: 'center' }}>
      <h1>{dict.common.errorTitle}</h1>
      <p className="muted" style={{ margin: '12px 0 24px' }}>{dict.common.errorText}</p>
      <button type="button" className="btn btn-primary" onClick={() => reset()}>{dict.common.retry}</button>
    </div>
  );
}
