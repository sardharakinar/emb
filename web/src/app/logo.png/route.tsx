import { ImageResponse } from 'next/og';
import { BrandMark } from '@/components/seo/OgCard';

export function GET() {
  return new ImageResponse(<BrandMark size={512} />, {
    width: 512,
    height: 512,
    headers: { 'Cache-Control': 'public, max-age=86400, immutable' },
  });
}
