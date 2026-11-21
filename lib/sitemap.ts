// lib/sitemap.ts
// Shared helpers for every sitemap route. One place for the site URL, XML
// escaping, response headers and paginated Supabase reads, so each route is
// only "what rows go in" and nothing else.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { SITE_URL } from './site';
export { SITE_URL };

// Job statuses that get a URL in the job sitemaps. The sitemap index (which
// counts them) and the job sitemap pages (which list them) must agree, so the
// list lives here once.
export const INDEXABLE_JOB_STATUSES = ['active', 'expired_indexed', 'expired'];

// Supabase (PostgREST) silently truncates a select to 1,000 rows unless you
// page through it. Every table-backed sitemap goes through fetchAllRows so it
// can never silently stop at 1,000 URLs as the tables grow.
const PAGE_SIZE = 1000;

export interface SitemapEntry {
  loc: string;
  /** Only pass a real last-modified date. Omit it rather than inventing one. */
  lastmod?: string | Date | null;
}

export interface SitemapIndexEntry {
  loc: string;
  lastmod?: string | Date | null;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatLastmod(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function lastmodTag(value: string | Date | null | undefined): string {
  const formatted = formatLastmod(value);
  return formatted ? `\n    <lastmod>${formatted}</lastmod>` : '';
}

export function buildUrlset(entries: SitemapEntry[]): string {
  const seen = new Set<string>();
  const body = entries
    .filter((e) => {
      if (!e.loc || seen.has(e.loc)) return false;
      seen.add(e.loc);
      return true;
    })
    .map((e) => `  <url>\n    <loc>${escapeXml(e.loc)}</loc>${lastmodTag(e.lastmod)}\n  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildSitemapIndex(entries: SitemapIndexEntry[]): string {
  const body = entries
    .map((e) => `  <sitemap>\n    <loc>${escapeXml(e.loc)}</loc>${lastmodTag(e.lastmod)}\n  </sitemap>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

export function xmlResponse(xml: string, sMaxAge = 3600): Response {
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=86400`,
    },
  });
}

export function errorResponse(label: string, detail?: unknown): Response {
  console.error(`[sitemap] ${label}`, detail ?? '');
  // 503 (not 500) tells crawlers "try again later" instead of "this URL is broken".
  return new Response(`Sitemap temporarily unavailable: ${label}`, { status: 503, headers: { 'Retry-After': '300' } });
}

export function getSitemapSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Reads every row of a query, 1,000 at a time. `buildQuery` receives the
 * inclusive range and must return the query with a STABLE order (add a unique
 * tiebreaker such as `id`), otherwise pages can overlap or skip rows.
 */
export async function fetchAllRows<T>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}
