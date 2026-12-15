import { Suspense } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { OtpForm } from './OtpForm';
import styles from './AuthPage.module.scss';

type Props = {
  locale: Locale;
  title: string;
  text: string;
  presetRole?: 'worker' | 'employer';
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function WithNext({ locale, title, text, presetRole, searchParams }: Props) {
  const params = await searchParams;
  const next = typeof params.next === 'string' ? params.next : undefined;
  const deleted = params.deleted === '1';
  return (
    <>
      {deleted && <p className={`alert alert-info ${styles.notice}`} role="status">{getDictionary(locale).settings.deleted}</p>}
      <OtpForm title={title} text={text} presetRole={presetRole} next={next} />
    </>
  );
}

export function AuthPage(props: Props) {
  const { title, text, presetRole } = props;
  return (
    <div className={`page ${styles.wrap}`}>
      <Suspense fallback={<OtpForm title={title} text={text} presetRole={presetRole} />}>
        <WithNext {...props} />
      </Suspense>
    </div>
  );
}
