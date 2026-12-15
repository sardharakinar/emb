import { describe, expect, it } from 'vitest';
import { pageMetadata, pageNumber } from '@/lib/seo';
import { sitemapIndex, urlset } from '@/lib/sitemap';
import { searchQuery, pickQuery, toQueryString } from '@/lib/query';

describe('pageMetadata', () => {
  it('builds canonical, hreflang and sharing tags', () => {
    const meta = pageMetadata({ locale: 'hi', path: '/jobs/surat', title: 'Surat jobs', description: 'd' });
    expect(meta.alternates?.canonical).toBe('http://localhost:3000/hi/jobs/surat');
    expect(meta.alternates?.languages).toMatchObject({
      en: 'http://localhost:3000/en/jobs/surat',
      gu: 'http://localhost:3000/gu/jobs/surat',
      'x-default': 'http://localhost:3000/en/jobs/surat',
    });
    expect(meta.openGraph).toMatchObject({ locale: 'hi_IN', images: [{ url: 'http://localhost:3000/hi/opengraph-image' }] });
    expect(meta.robots).toBeUndefined();
  });

  it('keeps the page number in the canonical and title from page 2', () => {
    const meta = pageMetadata({ locale: 'en', path: '/jobs', title: 'Embroidery jobs', page: 3 });
    expect(meta.alternates?.canonical).toBe('http://localhost:3000/en/jobs?page=3');
    expect(meta.title).toBe('Embroidery jobs – Page 3');
  });

  it('marks pages noindex but still followable', () => {
    expect(pageMetadata({ locale: 'en', path: '/x', title: 'x', noindex: true }).robots).toEqual({ index: false, follow: true });
  });

  it('reads only sensible page numbers', () => {
    expect(pageNumber('2')).toBe(2);
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber('0')).toBe(1);
    expect(pageNumber('abc')).toBe(1);
    expect(pageNumber('1.5')).toBe(1);
    expect(pageNumber('5000')).toBe(1);
  });
});

describe('sitemap XML', () => {
  it('lists every page in all languages with alternates and escapes URLs', () => {
    const xml = urlset([{ path: '/job/a&b', lastmod: '2026-12-14T10:00:00.000Z' }, { path: '/' }]);
    expect(xml.match(/<url>/g)).toHaveLength(6);
    expect(xml).toContain('<loc>http://localhost:3000/gu/job/a&amp;b</loc>');
    expect(xml).toContain('hreflang="x-default" href="http://localhost:3000/en/job/a&amp;b"');
    expect(xml).toContain('<lastmod>2026-12-14T10:00:00.000Z</lastmod>');
    expect(xml).toContain('<loc>http://localhost:3000/en</loc>');
    expect(xml).not.toContain('a&b');
  });

  it('drops invalid dates', () => {
    expect(urlset([{ path: '/faq', lastmod: 'not-a-date' }])).not.toContain('<lastmod>');
  });

  it('builds the sitemap index', () => {
    const xml = sitemapIndex([{ name: 'pages.xml' }, { name: 'jobs-1.xml', lastmod: '2026-12-14T10:00:00.000Z' }]);
    expect(xml).toContain('<loc>http://localhost:3000/sitemaps/jobs-1.xml</loc><lastmod>2026-12-14T10:00:00.000Z</lastmod>');
    expect(xml.match(/<sitemap>/g)).toHaveLength(2);
  });
});

describe('query helpers', () => {
  it('keeps allowed keys only and joins repeated values', () => {
    expect(pickQuery({ q: ' zari ', category: ['a', 'b'], evil: 'x', city: '' }, ['q', 'category', 'city'])).toEqual({ q: 'zari', category: 'a,b' });
  });

  it('ignores very long values', () => {
    expect(pickQuery({ q: 'x'.repeat(401) }, ['q'])).toEqual({});
  });

  it('lets path values win over query values', () => {
    expect(searchQuery({ city: 'mumbai', page: '2' }, { city: 'surat', category: undefined })).toEqual({ city: 'surat', page: '2' });
  });

  it('builds query strings without empty values', () => {
    expect(toQueryString({ a: '1', b: '', c: undefined, d: 0 })).toBe('?a=1&d=0');
    expect(toQueryString({})).toBe('');
  });
});
