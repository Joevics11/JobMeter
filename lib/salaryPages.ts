// lib/salaryPages.ts
// Content gate + data access for /salary/[role]/[country].
//
// The rule: a salary page is indexable only when YOU have written real content
// for it. Everything (the page route, the hub, the sitemap, internal links)
// goes through isPublishable(), so there is one definition of "has content".

import { SITE_URL } from './site';
import { COUNTRY_BY_SLUG, ROLE_BY_SLUG } from './salarySlugs';

/** Minimum words of your own article text before a page goes live. */
export const MIN_WORDS = 500;

export interface SalaryFaq { question: string; answer: string }
export interface SalarySource { title: string; url: string }

export interface SalaryPageRow {
  id: string;
  role_slug: string;
  country_slug: string;
  status: string;
  meta_title: string | null;
  meta_description: string | null;
  h1_title: string | null;
  excerpt: string | null;
  content: string | null;
  faqs: SalaryFaq[] | null;
  sources: SalarySource[] | null;
  author_name: string | null;
  published_at: string | null;
  updated_at: string | null;
}

export function countWords(markdown: string | null | undefined): number {
  if (!markdown) return 0;
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')          // code blocks
    .replace(/<[^>]+>/g, ' ')                 // inline html
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')    // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')  // keep link text, drop url
    .replace(/[#>*_`|~-]+/g, ' ');            // markdown punctuation
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export function isPublishable(row: SalaryPageRow | null | undefined): row is SalaryPageRow {
  if (!row) return false;
  if (row.status !== 'published') return false;
  if (!ROLE_BY_SLUG[row.role_slug] || !COUNTRY_BY_SLUG[row.country_slug]) return false;
  if (!row.meta_title?.trim() || !row.meta_description?.trim() || !row.h1_title?.trim()) return false;
  if (!row.published_at) return false;
  return countWords(row.content) >= MIN_WORDS;
}

const SELECT =
  'id,role_slug,country_slug,status,meta_title,meta_description,h1_title,excerpt,content,faqs,sources,author_name,published_at,updated_at';

async function query(params: Record<string, string>): Promise<SalaryPageRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const qs = new URLSearchParams({ select: SELECT, status: 'eq.published', ...params });
    const res = await fetch(`${url}/rest/v1/salary_pages?${qs.toString()}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    return (await res.json()) as SalaryPageRow[];
  } catch {
    return [];
  }
}

export async function getSalaryPage(roleSlug: string, countrySlug: string): Promise<SalaryPageRow | null> {
  const rows = await query({ role_slug: `eq.${roleSlug}`, country_slug: `eq.${countrySlug}`, limit: '1' });
  // Match slugs explicitly rather than trusting rows[0], so a wrong row can never render at a URL.
  const row = rows.find((r) => r.role_slug === roleSlug && r.country_slug === countrySlug);
  return isPublishable(row) ? row : null;
}

/** All live pages (content gate applied). Content is fetched so the word count is real. */
export async function getAllLiveSalaryPages(): Promise<SalaryPageRow[]> {
  const rows: SalaryPageRow[] = [];
  for (let from = 0; ; from += 1000) {
    const batch = await query({ order: 'published_at.desc', limit: '1000', offset: String(from) });
    rows.push(...batch);
    if (batch.length < 1000) break;
  }
  return rows.filter(isPublishable);
}

export const salaryUrl = (roleSlug: string, countrySlug: string) =>
  `${SITE_URL}/salary/${roleSlug}/${countrySlug}`;
