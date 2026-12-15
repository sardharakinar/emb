import { notFound } from 'next/navigation';
import { hasLocale, type Locale } from './i18n/config';
import { getDictionary } from './i18n/dictionaries';

export async function localeFrom(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  return locale;
}

export function dictFor(locale: Locale) {
  return getDictionary(locale);
}
