import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AuthPage } from '@/components/forms/AuthPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/register/worker'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/register/worker', title: dict.meta.registerWorkerTitle, noindex: true });
}

export default async function RegisterWorkerPage({ params, searchParams }: PageProps<'/[locale]/register/worker'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return <AuthPage locale={locale} title={dict.auth.registerWorkerTitle} text={dict.auth.registerWorkerText} presetRole="worker" searchParams={searchParams} />;
}
