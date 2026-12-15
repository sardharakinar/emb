import type { MetadataRoute } from 'next';
import { siteName } from '@/lib/api/config';
import { brand } from '@/lib/brand';
import { getDictionary } from '@/lib/i18n/dictionaries';

export default function manifest(): MetadataRoute.Manifest {
  const dict = getDictionary('en');
  return {
    name: siteName,
    short_name: siteName,
    description: dict.meta.siteDescription,
    start_url: '/en',
    display: 'standalone',
    background_color: brand.bg,
    theme_color: brand.primary,
    icons: [{ src: '/logo.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
  };
}
