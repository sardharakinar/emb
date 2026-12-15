import type { Metadata } from 'next';
import { locales, ogLocale, type Locale } from './i18n/config';
import { siteName, siteUrl } from './api/config';
import { getDictionary } from './i18n/dictionaries';
import { interpolate } from './i18n/format';

export function pageNumber(value: string | undefined) {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 && page <= 1000 ? page : 1;
}

export function pageMetadata({
  locale,
  path,
  title,
  description,
  noindex = false,
  page = 1,
  image,
}: {
  locale: Locale;
  path: string;
  title: string;
  description?: string;
  noindex?: boolean;
  page?: number;
  image?: string;
}): Metadata {
  const clean = path === '/' ? '' : path;
  const suffix = page > 1 ? `?page=${page}` : '';
  const fullTitle = page > 1 ? `${title} – ${interpolate(getDictionary(locale).meta.pageN, { page })}` : title;
  const url = `${siteUrl}/${locale}${clean}${suffix}`;
  const images = [{ url: `${siteUrl}${image ?? `/${locale}/opengraph-image`}`, width: 1200, height: 630, alt: siteName }];
  const languages = Object.fromEntries(locales.map((l) => [l, `${siteUrl}/${l}${clean}${suffix}`]));
  return {
    title: fullTitle,
    description,
    alternates: { canonical: url, languages: { ...languages, 'x-default': `${siteUrl}/en${clean}${suffix}` } },
    openGraph: { title: fullTitle, description, siteName, locale: ogLocale[locale], type: 'website', url, images },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}
