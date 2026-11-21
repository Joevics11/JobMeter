// app/sitemap-content.xml/route.ts
// Published company pages (/company/[slug]).

import { SITE_URL, buildUrlset, errorResponse, fetchAllRows, getSitemapSupabase, xmlResponse } from '@/lib/sitemap';

export const revalidate = 3600;

interface CompanyRow {
  id: string;
  slug: string | null;
  updated_at: string | null;
}

export async function GET() {
  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  try {
    const rows = await fetchAllRows<CompanyRow>((from, to) =>
      supabase
        .from('companies')
        .select('id, slug, updated_at')
        .eq('is_published', true)
        .order('id', { ascending: true })
        .range(from, to)
    );

    return xmlResponse(
      buildUrlset(
        rows.filter((r) => r.slug).map((r) => ({ loc: `${SITE_URL}/company/${r.slug}`, lastmod: r.updated_at }))
      )
    );
  } catch (err) {
    return errorResponse('companies query failed', err);
  }
}
