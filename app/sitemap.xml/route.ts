// app/sitemap.xml/route.ts
// The sitemap INDEX. The previous app/sitemap.ts used Next's MetadataRoute
// helper, which can only emit a <urlset> of pages, so the child sitemaps were
// listed as if they were web pages and crawlers never treated them as
// sitemaps. This emits a real <sitemapindex>.

import {
  INDEXABLE_JOB_STATUSES,
  SITE_URL,
  buildSitemapIndex,
  getSitemapSupabase,
  xmlResponse,
  type SitemapIndexEntry,
} from '@/lib/sitemap';

export const revalidate = 3600;

const JOBS_PER_SITEMAP = 1000;
const JOBS_TABLE = 'jobs';

const CHILD_SITEMAPS = [
  'sitemap-static.xml',
  'sitemap-tools.xml',
  'sitemap-category.xml',
  'sitemap-content.xml',
  'sitemap-blogs.xml',
  'sitemap-cv-templates.xml',
  'sitemap-cover-letter-templates.xml',
  'sitemap-documents.xml',
  'sitemap-salary.xml',
];

export async function GET() {
  const entries: SitemapIndexEntry[] = CHILD_SITEMAPS.map((file) => ({ loc: `${SITE_URL}/${file}` }));

  try {
    const supabase = getSitemapSupabase();
    if (supabase) {
      const { count, error } = await supabase
        .from(JOBS_TABLE)
        .select('id', { count: 'exact', head: true })
        .in('status', INDEXABLE_JOB_STATUSES);

      if (error) {
        console.error('[sitemap] job count failed:', error.message);
      } else if (count && count > 0) {
        const pages = Math.ceil(count / JOBS_PER_SITEMAP);
        for (let i = 1; i <= pages; i++) {
          entries.push({ loc: `${SITE_URL}/sitemap-jobs/${i}.xml` });
        }
      }
    }
  } catch (err) {
    console.error('[sitemap] index generation error:', err);
  }

  return xmlResponse(buildSitemapIndex(entries));
}
