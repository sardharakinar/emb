import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/api/config';
import { locales } from '@/lib/i18n/config';

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['login', 'register', 'dashboard', 'account'].flatMap((p) => locales.map((l) => `/${l}/${p}`));
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: privatePaths }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
