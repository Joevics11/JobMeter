// app/sitemap-jobs/[page]/route.ts
// Paginated job sitemaps: /sitemap-jobs/1.xml, /sitemap-jobs/2.xml, ...
// Includes active, expired_indexed and expired jobs — expired job pages still
// serve related jobs and stay indexed.

import {
  INDEXABLE_JOB_STATUSES,
  SITE_URL,
  buildUrlset,
  errorResponse,
  getSitemapSupabase,
  xmlResponse,
} from '@/lib/sitemap';

export const revalidate = 3600;

const JOBS_TABLE = 'jobs';
const JOBS_PER_SITEMAP = 1000;

// Jobs created before this date keep their old /jobs/slug URL format.
// Jobs created on or after it use /jobs/country/slug.
const COUNTRY_URL_CUTOFF = '2026-05-30';

function buildJobUrl(job: { slug: string; country: string[] | null; created_at: string }): string {
  const isNew = job.created_at >= COUNTRY_URL_CUTOFF;
  if (isNew && Array.isArray(job.country) && job.country.length > 0) {
    const countrySlug = job.country[0]
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    return `${SITE_URL}/jobs/${countrySlug}/${job.slug}`;
  }
  return `${SITE_URL}/jobs/${job.slug}`;
}

export async function GET(_request: Request, props: { params: Promise<{ page: string }> }) {
  const params = await props.params;
  // The index links to "/sitemap-jobs/3.xml", so the param arrives as "3.xml".
  const page = Number(params.page.replace(/\.xml$/i, ''));
  if (!Number.isInteger(page) || page < 1) {
    return new Response('Invalid page number', { status: 400 });
  }

  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  const from = (page - 1) * JOBS_PER_SITEMAP;
  const to = from + JOBS_PER_SITEMAP - 1;

  // Stable order: created_at alone has ties, which let rows repeat or vanish
  // between pages. `id` breaks the tie.
  const { data: jobs, error } = await supabase
    .from(JOBS_TABLE)
    .select('id, slug, updated_at, country, created_at')
    .in('status', INDEXABLE_JOB_STATUSES)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  if (error) return errorResponse(`jobs page ${page} query failed`, error.message);
  if (!jobs || jobs.length === 0) return new Response('Page not found', { status: 404 });

  return xmlResponse(
    buildUrlset(
      jobs
        .filter((job) => job.slug)
        .map((job) => ({ loc: buildJobUrl(job), lastmod: job.updated_at ?? job.created_at }))
    )
  );
}
