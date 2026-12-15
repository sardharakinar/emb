import path from 'node:path';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

function origin(value: string | undefined) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

const apiOrigin = origin(process.env.NEXT_PUBLIC_API_URL) ?? 'http://localhost:4000';
const mediaOrigin = origin(process.env.NEXT_PUBLIC_MEDIA_URL);
const httpsSite = (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://');

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${apiOrigin} ${mediaOrigin ?? 'https:'}`,
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin} https://*.r2.cloudflarestorage.com${isDev ? ' ws: wss:' : ''}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(httpsSite ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(httpsSite ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
];

const privatePages = ['account', 'login', 'register', 'dashboard'];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  sassOptions: {
    loadPaths: [path.join(process.cwd(), 'src/styles')],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      ...privatePages.flatMap((page) => [
        { source: `/:locale(en|hi|gu)/${page}`, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
        { source: `/:locale(en|hi|gu)/${page}/:rest*`, headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      ]),
    ];
  },
};

export default nextConfig;
