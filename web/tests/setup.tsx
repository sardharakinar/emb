import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

export const router = { replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/en',
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode; prefetch?: boolean }) => {
    const { prefetch, ...anchor } = rest as typeof rest & { prefetch?: boolean };
    void prefetch;
    return <a href={href} {...anchor}>{children}</a>;
  },
}));

afterEach(() => {
  cleanup();
  router.replace.mockReset();
  router.push.mockReset();
  router.refresh.mockReset();
});
