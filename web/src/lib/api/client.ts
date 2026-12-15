import { publicApiUrl } from './config';
import { readEnvelope } from './errors';

type Options = { method?: string; body?: unknown; token?: string | null; signal?: AbortSignal };

export async function apiRequest<T>(path: string, { method = 'GET', body, token, signal }: Options = {}) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(publicApiUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
    signal,
  });
  return readEnvelope<T>(res);
}
