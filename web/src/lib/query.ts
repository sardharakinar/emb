export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function pickQuery(params: SearchParamsRecord, allowed: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of allowed) {
    const raw = params[key];
    const value = Array.isArray(raw) ? raw.filter(Boolean).join(',') : raw;
    if (value && value.length <= 400) out[key] = value.trim();
  }
  return out;
}

export function toQueryString(query: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const JOB_QUERY_KEYS = ['q', 'category', 'city', 'area', 'radiusKm', 'jobType', 'experience', 'minSalary', 'product', 'verified', 'workFromHome', 'employer', 'sort', 'page'] as const;

export const DESIGNER_QUERY_KEYS = ['q', 'category', 'city', 'area', 'software', 'availability', 'minExperience', 'ratePer', 'sort', 'page'] as const;

export function searchQuery(userQuery: Record<string, string>, pathQuery: Record<string, string | undefined>): Record<string, string> {
  return { ...userQuery, ...Object.fromEntries(Object.entries(pathQuery).filter((entry): entry is [string, string] => !!entry[1])) };
}
