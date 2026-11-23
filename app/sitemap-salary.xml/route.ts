// app/sitemap-salary.xml/route.ts
// Lists ONLY salary pages that pass the content gate (published + enough real
// words). Unwritten combinations never appear, so crawlers are never pointed
// at pages that would 404.

import { SITE_URL, buildUrlset, errorResponse, xmlResponse } from '@/lib/sitemap';
import { getAllLiveSalaryPages, salaryUrl } from '@/lib/salaryPages';

export const revalidate = 3600;

export async function GET() {
  try {
    const pages = await getAllLiveSalaryPages();
    const entries = pages.map((p) => ({
      loc: salaryUrl(p.role_slug, p.country_slug),
      lastmod: p.updated_at || p.published_at,
    }));
    if (pages.length > 0) entries.unshift({ loc: `${SITE_URL}/salary`, lastmod: pages[0].updated_at });
    return xmlResponse(buildUrlset(entries));
  } catch (err) {
    return errorResponse('salary pages query failed', err);
  }
}
