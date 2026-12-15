'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';

export function ShareButton({ title, url }: { title: string; url: string }) {
  const { dict } = useI18n();
  const [copied, setCopied] = useState(false);

  async function share() {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" className="btn btn-outline" onClick={share}>
      <Icon name="share" /> {copied ? dict.job.copied : dict.job.share}
    </button>
  );
}
