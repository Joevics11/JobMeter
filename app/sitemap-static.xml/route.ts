// app/sitemap-static.xml/route.ts
// Hub and landing pages that are not backed by a database table. Individual
// tools, categories, companies, blog posts, templates, documents and jobs each
// have their own sitemap.
//
// No <lastmod> is emitted: these pages have no real modification date, and a
// fake "now" on every request teaches Google to ignore lastmod everywhere.

import { SITE_URL, buildUrlset, xmlResponse } from '@/lib/sitemap';

export const revalidate = 86400;

const STATIC_PATHS = [
  '',
  '/about',
  '/contact',
  '/jobs',
  '/latest-jobs',
  '/jobs/intern',
  '/jobs/remote',
  '/jobs/accommodation',
  '/category',
  '/company',
  '/blog',
  '/resource',
  '/tools',
  '/volunteer',
  '/cv',
  '/cv/create',
  '/cv-templates',
  '/cover-letter-templates',
  '/documents',
  '/rates',
  '/docs',
];

export async function GET() {
  return xmlResponse(buildUrlset(STATIC_PATHS.map((path) => ({ loc: `${SITE_URL}${path}` }))), 86400);
}
