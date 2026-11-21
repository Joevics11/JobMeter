// app/sitemap-category.xml/route.ts
// The old version filtered website_country = 'gulf' and defaulted to
// gulf.jobmeter.app, while /category itself filters 'nigeria' — so this
// sitemap was returning zero URLs for the live site. The filter now matches
// app/category/page.tsx.

import { SITE_URL, buildUrlset, errorResponse, fetchAllRows, getSitemapSupabase, xmlResponse } from '@/lib/sitemap';

export const revalidate = 3600;

interface CategoryRow {
  id: string;
  slug: string | null;
  updated_at: string | null;
}

export async function GET() {
  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  try {
    const rows = await fetchAllRows<CategoryRow>((from, to) =>
      supabase
        .from('category_job_pages')
        .select('id, slug, updated_at')
        .eq('is_published', true)
        .eq('website_country', 'nigeria')
        .order('id', { ascending: true })
        .range(from, to)
    );

    return xmlResponse(
      buildUrlset(
        rows.filter((r) => r.slug).map((r) => ({ loc: `${SITE_URL}/category/${r.slug}`, lastmod: r.updated_at }))
      )
    );
  } catch (err) {
    return errorResponse('category pages query failed', err);
  }
}
