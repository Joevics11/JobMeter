// app/sitemap-documents.xml/route.ts
// NEW: the /documents/[type]/[country] template pages were in no sitemap at
// all. Supabase is the source of truth for which of them exist (the page
// itself 404s when no published row matches), so this lists exactly those.

import { SITE_URL, buildUrlset, errorResponse, fetchAllRows, getSitemapSupabase, xmlResponse } from '@/lib/sitemap';

export const revalidate = 3600;

interface TemplateRow {
  id: string;
  document_type: string | null;
  country: string | null;
  updated_at: string | null;
}

export async function GET() {
  const supabase = getSitemapSupabase();
  if (!supabase) return errorResponse('supabase credentials missing');

  try {
    const rows = await fetchAllRows<TemplateRow>((from, to) =>
      supabase
        .from('document_templates')
        .select('id, document_type, country, updated_at')
        .eq('status', 'published')
        .order('id', { ascending: true })
        .range(from, to)
    );

    return xmlResponse(
      buildUrlset(
        rows
          .filter((r) => r.document_type && r.country)
          .map((r) => ({
            loc: `${SITE_URL}/documents/${encodeURIComponent(r.document_type!)}/${encodeURIComponent(r.country!)}`,
            lastmod: r.updated_at,
          }))
      )
    );
  } catch (err) {
    return errorResponse('document templates query failed', err);
  }
}
