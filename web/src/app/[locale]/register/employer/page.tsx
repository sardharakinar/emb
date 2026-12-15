import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AuthPage } from '@/components/forms/AuthPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/register/employer'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/register/employer', title: dict.meta.registerEmployerTitle, noindex: true });
}

export default async function RegisterEmployerPage({ params, searchParams }: PageProps<'/[locale]/register/employer'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return <AuthPage locale={locale} title={dict.auth.registerEmployerTitle} text={dict.auth.registerEmployerText} presetRole="employer" searchParams={searchParams} />;
}
