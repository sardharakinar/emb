import { siteUrl } from './api/config';
import { defaultLocale, locales } from './i18n/config';

export type SitemapEntry = { path: string; lastmod?: string | null };

export const STATIC_PATHS = ['/', '/jobs', '/designers', '/about', '/faq', '/contact', '/privacy', '/terms'];

export const MAX_LANDINGS = 12000;

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function day(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function localeUrl(locale: string, path: string) {
  return `${siteUrl}/${locale}${path === '/' ? '' : path}`;
}

export function urlset(entries: SitemapEntry[]) {
  const rows = entries.flatMap(({ path, lastmod }) => {
    const alternates = [
      ...locales.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(localeUrl(l, path))}"/>`),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(localeUrl(defaultLocale, path))}"/>`,
    ].join('');
    const mod = day(lastmod);
    return locales.map((l) => `<url><loc>${escapeXml(localeUrl(l, path))}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}${alternates}</url>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

export function sitemapIndex(items: { name: string; lastmod?: string | null }[]) {
  const rows = items.map(({ name, lastmod }) => {
    const mod = day(lastmod);
    return `<sitemap><loc>${escapeXml(`${siteUrl}/sitemaps/${name}`)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</sitemap>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</sitemapindex>\n`;
}

export function xmlResponse(body: string) {
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=1800',
    },
  });
}

export function unavailable() {
  return new Response('Sitemap is temporarily unavailable', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' } });
}
