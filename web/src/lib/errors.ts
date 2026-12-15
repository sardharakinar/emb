import { ApiError } from './api/errors';
import type { Dictionary } from './i18n/dictionaries';

export function errorText(err: unknown, dict: Dictionary): string {
  const map = dict.errors as Record<string, string>;
  if (err instanceof ApiError) return map[err.code] ?? map.default;
  if (err instanceof Error && err.message in map) return map[err.message];
  return map.NETWORK;
}

export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== 'VALIDATION_ERROR' || !Array.isArray(err.details)) return {};
  const out: Record<string, string> = {};
  for (const d of err.details as { field?: string; message?: string }[]) {
    const key = (d.field || '').split('.')[0];
    if (key && !out[key]) out[key] = d.message || '';
  }
  return out;
}
