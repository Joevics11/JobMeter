// app/sitemap-blogs.xml/route.ts
// Published blog posts. The country filter mirrors app/blog/[slug]/page.tsx
// (which only resolves country = 'nigeria'), so the sitemap never lists a URL
// that the page would 404 on.

import { SITE_URL, buildUrlset, errorResponse, fetchAllRows, getSitemapSupabase, xmlResponse } from '@/lib/sitemap';

export const revalidate = 3600;

interface BlogRow {
  id: string;
  slug: string | null;
  updated_at: string | null;
}

export async function GET() {
  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  try {
    const rows = await fetchAllRows<BlogRow>((from, to) =>
      supabase
        .from('blogs')
        .select('id, slug, updated_at')
        .eq('is_published', true)
        .eq('country', 'nigeria')
        .order('id', { ascending: true })
        .range(from, to)
    );

    return xmlResponse(
      buildUrlset(
        rows.filter((r) => r.slug).map((r) => ({ loc: `${SITE_URL}/blog/${r.slug}`, lastmod: r.updated_at }))
      )
    );
  } catch (err) {
    return errorResponse('blogs query failed', err);
  }
}
