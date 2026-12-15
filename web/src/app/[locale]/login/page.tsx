import type { Metadata } from 'next';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { pageMetadata } from '@/lib/seo';
import { AuthPage } from '@/components/forms/AuthPage';

export async function generateMetadata({ params }: PageProps<'/[locale]/login'>): Promise<Metadata> {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return pageMetadata({ locale, path: '/login', title: dict.meta.loginTitle, noindex: true });
}

export default async function LoginPage({ params, searchParams }: PageProps<'/[locale]/login'>) {
  const locale = await localeFrom(params);
  const dict = getDictionary(locale);
  return <AuthPage locale={locale} title={dict.auth.phoneTitle} text={dict.auth.phoneText} searchParams={searchParams} />;
}
