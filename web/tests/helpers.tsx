import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { AuthProvider } from '@/lib/auth/AuthProvider';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/config';

export const API = 'http://localhost:4000/api/v1';

type Reply = { status?: number; body: unknown };
type Handler = (body: unknown, init: RequestInit) => Reply;

export function mockApi(routes: Record<string, Reply | Handler>) {
  const calls: { method: string; path: string; body: unknown; headers: Record<string, string> }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = (init.method || 'GET').toUpperCase();
    const path = url.pathname.replace('/api/v1', '') + url.search;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body, headers: (init.headers || {}) as Record<string, string> });
    const key = `${method} ${path}`;
    const route = routes[key] ?? routes[`${method} ${url.pathname.replace('/api/v1', '')}`];
    if (!route) return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: key } }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    const reply = typeof route === 'function' ? route(body, init) : route;
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, fetchMock };
}

export const ok = (data: unknown, meta?: unknown): Reply => ({ body: { success: true, data, ...(meta ? { meta } : {}) } });
export const fail = (status: number, code: string, details?: unknown): Reply => ({ status, body: { success: false, error: { code, message: code, details } } });

export const anonymous = { 'POST /auth/refresh': fail(401, 'UNAUTHENTICATED') };

export const signedIn = (role: 'worker' | 'employer' = 'worker') => ({
  'POST /auth/refresh': ok({ accessToken: 'token-1', user: { id: 'u1', mobile: '+919825012345', role, status: 'active', preferredLanguage: 'en' } }),
});

export function renderWithProviders(ui: ReactNode, locale: Locale = 'en') {
  return render(
    <I18nProvider locale={locale} dict={getDictionary(locale)}>
      <AuthProvider>{ui}</AuthProvider>
    </I18nProvider>,
  );
}

export const dict = getDictionary('en');
