import { ImageResponse } from 'next/og';
import { siteName, siteUrl } from '@/lib/api/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { OgCard, ogSize } from '@/components/seo/OgCard';

export const size = ogSize;
export const contentType = 'image/png';
export const alt = siteName;

export default function Image() {
  const dict = getDictionary('en');
  return new ImageResponse(
    <OgCard site={siteName} title={dict.meta.homeTitle} lines={[dict.footer.tagline]} footer={new URL(siteUrl).host} />,
    size,
  );
}
