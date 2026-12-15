import { cacheLife } from 'next/cache';
import { serverApiUrl } from './config';
import { ApiError, readEnvelope } from './errors';
import type {
  Category, DesignerCard, DesignerDetail, JobCard, JobDetail, ListMeta, Location, MasterItem, PublicSettings, SitemapSummary,
} from '@/types/api';

export type QueryValues = Record<string, string>;

async function apiGet<T>(path: string, query: QueryValues = {}) {
  const url = new URL(serverApiUrl + path);
  for (const [key, value] of Object.entries(query)) {
    if (value !== '') url.searchParams.set(key, value);
  }
  let res: Response;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.INTERNAL_API_KEY) headers['X-Internal-Key'] = process.env.INTERNAL_API_KEY;
    res = await fetch(url, { headers });
  } catch (err) {
    throw new Error(`API is not reachable at ${serverApiUrl}. Start the backend or set API_URL. (${(err as Error).message})`);
  }
  return readEnvelope<T>(res);
}

async function orNull<T>(promise: Promise<{ data: T }>): Promise<T | null> {
  try {
    return (await promise).data;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null;
    throw err;
  }
}

export async function getCategories(): Promise<Category[]> {
  'use cache';
  cacheLife('hours');
  return (await apiGet<Category[]>('/categories')).data;
}

export async function getCities(): Promise<Location[]> {
  'use cache';
  cacheLife('hours');
  const countries = (await apiGet<Location[]>('/locations', { type: 'country' })).data;
  const states = (await Promise.all(countries.map((c) => apiGet<Location[]>('/locations', { type: 'state', parent: c.id })))).flatMap((r) => r.data);
  return (await Promise.all(states.map((s) => apiGet<Location[]>('/locations', { type: 'city', parent: s.id })))).flatMap((r) => r.data);
}

export async function getAreas(cityId: string): Promise<Location[]> {
  'use cache';
  cacheLife('hours');
  return (await orNull(apiGet<Location[]>('/locations', { type: 'area', parent: cityId }))) || [];
}

export async function getMasterData(type: 'skill' | 'software' | 'product' | 'education'): Promise<MasterItem[]> {
  'use cache';
  cacheLife('hours');
  return (await apiGet<MasterItem[]>('/master-data', { type })).data;
}

export async function getPublicSettings(): Promise<PublicSettings | null> {
  'use cache';
  cacheLife('hours');
  return orNull(apiGet<PublicSettings>('/settings/public'));
}

export async function searchJobs(query: QueryValues): Promise<{ items: JobCard[]; meta: ListMeta } | null> {
  'use cache';
  cacheLife('minutes');
  try {
    const { data, meta } = await apiGet<JobCard[]>('/jobs', query);
    return { items: data, meta: meta as ListMeta };
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) return null;
    throw err;
  }
}

export async function getJob(slug: string): Promise<JobDetail | null> {
  'use cache';
  cacheLife('minutes');
  return orNull(apiGet<JobDetail>(`/jobs/${encodeURIComponent(slug)}`));
}

export async function searchDesigners(query: QueryValues): Promise<{ items: DesignerCard[]; meta: ListMeta } | null> {
  'use cache';
  cacheLife('minutes');
  try {
    const { data, meta } = await apiGet<DesignerCard[]>('/designers', query);
    return { items: data, meta: meta as ListMeta };
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) return null;
    throw err;
  }
}

export async function getDesigner(id: string): Promise<DesignerDetail | null> {
  'use cache';
  cacheLife('minutes');
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  return orNull(apiGet<DesignerDetail>(`/designers/${id}`));
}

export async function getSitemapSummary(): Promise<SitemapSummary> {
  'use cache';
  cacheLife('minutes');
  return (await apiGet<SitemapSummary>('/sitemap')).data;
}

export async function getSitemapJobs(page: number): Promise<{ slug: string; lastmod: string }[]> {
  'use cache';
  cacheLife('minutes');
  return (await apiGet<{ slug: string; lastmod: string }[]>('/sitemap/jobs', { page: String(page) })).data;
}

export async function getSitemapDesigners(page: number): Promise<{ id: string; lastmod: string }[]> {
  'use cache';
  cacheLife('minutes');
  return (await apiGet<{ id: string; lastmod: string }[]>('/sitemap/designers', { page: String(page) })).data;
}
