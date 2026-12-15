import { connection } from 'next/server';
import { getSitemapDesigners, getSitemapJobs, getSitemapSummary } from '@/lib/api/server';
import { MAX_LANDINGS, STATIC_PATHS, unavailable, urlset, xmlResponse, type SitemapEntry } from '@/lib/sitemap';

const PAGED = /^(jobs|designers)-([1-9]\d{0,3})\.xml$/;

async function entriesFor(name: string): Promise<SitemapEntry[] | null> {
  if (name === 'pages.xml') {
    const summary = await getSitemapSummary();
    const landings = summary.landings.slice(0, MAX_LANDINGS).map((l) => ({
      path: l.category ? `/jobs/${encodeURIComponent(l.city)}/${encodeURIComponent(l.category)}` : `/jobs/${encodeURIComponent(l.city)}`,
      lastmod: l.lastmod,
    }));
    return [...STATIC_PATHS.map((path) => ({ path })), ...landings];
  }
  const match = PAGED.exec(name);
  if (!match) return null;
  const page = Number(match[2]);
  if (match[1] === 'jobs') {
    const jobs = await getSitemapJobs(page);
    return jobs.length ? jobs.map((j) => ({ path: `/job/${encodeURIComponent(j.slug)}`, lastmod: j.lastmod })) : null;
  }
  const designers = await getSitemapDesigners(page);
  return designers.length ? designers.map((d) => ({ path: `/designer/${d.id}`, lastmod: d.lastmod })) : null;
}

export async function GET(_request: Request, ctx: RouteContext<'/sitemaps/[name]'>) {
  await connection();
  const { name } = await ctx.params;
  let entries: SitemapEntry[] | null;
  try {
    entries = await entriesFor(name);
  } catch {
    return unavailable();
  }
  if (!entries) return new Response('Not found', { status: 404 });
  return xmlResponse(urlset(entries));
}
