// app/sitemap-cv-templates.xml/route.ts
// One URL per published CV template role page. The role pages are keyed by
// role_slug (the URL has no country), so duplicates collapse to the most
// recently updated row — the same rule getAllPublishedRolePages() applies.

import { SITE_URL, buildUrlset, errorResponse, fetchAllRows, getSitemapSupabase, xmlResponse } from '@/lib/sitemap';

export const revalidate = 3600;

interface RolePageRow {
  id: string;
  role_slug: string | null;
  updated_at: string | null;
}

export async function GET() {
  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  try {
    const rows = await fetchAllRows<RolePageRow>((from, to) =>
      supabase
        .from('content_role_pages')
        .select('id, role_slug, updated_at')
        .eq('kind', 'cv')
        .eq('status', 'published')
        .order('id', { ascending: true })
        .range(from, to)
    );

    const latest = new Map<string, string | null>();
    for (const row of rows) {
      if (!row.role_slug) continue;
      const prev = latest.get(row.role_slug);
      if (prev === undefined || (row.updated_at && (!prev || row.updated_at > prev))) {
        latest.set(row.role_slug, row.updated_at);
      }
    }

    return xmlResponse(
      buildUrlset([...latest].map(([slug, updated]) => ({ loc: `${SITE_URL}/cv-templates/${slug}`, lastmod: updated })))
    );
  } catch (err) {
    return errorResponse('cv template pages query failed', err);
  }
}
