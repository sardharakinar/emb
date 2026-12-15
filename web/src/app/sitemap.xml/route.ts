import { connection } from 'next/server';
import { getSitemapSummary } from '@/lib/api/server';
import { sitemapIndex, unavailable, xmlResponse } from '@/lib/sitemap';

export async function GET() {
  await connection();
  let summary;
  try {
    summary = await getSitemapSummary();
  } catch {
    return unavailable();
  }
  const landingLast = summary.landings.reduce<string | null>((max, l) => (!max || l.lastmod > max ? l.lastmod : max), null);
  const items = [
    { name: 'pages.xml', lastmod: landingLast },
    ...Array.from({ length: summary.jobs.pages }, (_, i) => ({ name: `jobs-${i + 1}.xml`, lastmod: summary.jobs.lastmod })),
    ...Array.from({ length: summary.designers.pages }, (_, i) => ({ name: `designers-${i + 1}.xml`, lastmod: summary.designers.lastmod })),
  ];
  return xmlResponse(sitemapIndex(items));
}
