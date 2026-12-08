// app/category/[slug]/page.tsx
// Server component — metadata, structured data, ISR

import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import CategoryPageClient from './client';
import { SITE_URL } from '@/lib/site';
import { cache } from 'react';
import { fetchLocationJobs, fetchRelatedJobs } from '@/lib/locations/fetchJobs';
import { getCountrySlug } from '@/lib/countrySlugMap';

// ─── Types ────────────────────────────────────────────────────────────────────

export type SalaryRow = {
  role: string;
  min: number;
  max: number;
  currency: string;
  period: string;
};

export type SkillRow = {
  skill: string;
  type: 'technical' | 'soft';
};

export type AgencyRow = {
  name: string;
  url: string;
  note: string;
};

export type LinkRow = {
  label: string;
  slug: string;
};

export type FAQRow = {
  q: string;
  a: string;
};

export type CategoryJobPage = {
  id: string;
  slug: string;
  page_type: 'jobs_in_location' | 'role_in_location';

  // Worker filters
  filter_city: string | null;
  filter_state: string | null;
  filter_country: string | null;
  filter_sector: string | null;
  filter_role: string | null;

  // Core SEO
  h1: string;
  meta_title: string;
  meta_description: string;
  updated_at: string;

  // Content sections (all nullable — only write what you have)
  intro_html: string;
  hiring_trends_html: string | null;
  top_industries_html: string | null;
  salary_table_json: SalaryRow[] | null;
  salary_notes_html: string | null;
  cost_of_living_html: string | null;
  skills_json: SkillRow[] | null;
  qualifications_html: string | null;
  visa_html: string | null;
  employment_law_html: string | null;
  tax_html: string | null;
  work_environment_html: string | null;
  career_growth_html: string | null;
  job_types_html: string | null;
  graduates_html: string | null;
  how_to_apply_html: string | null;
  agencies_json: AgencyRow[] | null;
  cv_tips_html: string | null;
  interview_tips_html: string | null;
  housing_html: string | null;
  transport_html: string | null;
  healthcare_html: string | null;
  education_html: string | null;
  lifestyle_html: string | null;
  stats_html: string | null;
  role_comparison_html: string | null;
  faq_json: FAQRow[];
  conclusion_html: string | null;
  related_locations_json: LinkRow[];
  related_roles_json: LinkRow[];
};

// ─── Data fetching ────────────────────────────────────────────────────────────

async function getPage(slug: string): Promise<CategoryJobPage | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('category_job_pages')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .single();

  if (error || !data) return null;
  return data as CategoryJobPage;
}

// One load per request/render: the page row plus its server-matched jobs.
// Pages that filter by sector keep the old in-browser matching (sector is not
// part of the server match).
const loadPage = cache(async (slug: string) => {
  const page = await getPage(slug);
  if (!page) return null;
  if (page.filter_sector) return { page, jobs: undefined as any[] | undefined, related: undefined as any[] | undefined, activeCount: 0 };
  const result = await fetchLocationJobs({
    country: page.filter_country,
    state: page.filter_state,
    town: page.filter_city,
    role: page.filter_role,
  });
  // Lookup failed: fall back to the old in-browser matching rather than
  // rendering an empty (and noindexed) page.
  if (!result) return { page, jobs: undefined as any[] | undefined, related: undefined as any[] | undefined, activeCount: 0 };
  const { jobs, activeCount } = result;
  const related = await fetchRelatedJobs(page.filter_country, new Set(jobs.map((j) => j.id)));
  return { page, jobs, related, activeCount };
});

// ─── Static params ────────────────────────────────────────────────────────────

export async function generateStaticParams() {
  const supabase = createClient();
  const { data } = await supabase
    .from('category_job_pages')
    .select('slug')
    .eq('is_published', true);

  return (data ?? []).map((row) => ({ slug: row.slug }));
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const loaded = await loadPage(params.slug);
  if (!loaded) return { title: 'Not Found' };
  const { page, jobs } = loaded;

  return {
    // A page with no matching jobs at all stays out of the index.
    robots: jobs !== undefined && jobs.length === 0 ? { index: false, follow: true } : undefined,
    title: page.meta_title,
    description: page.meta_description,
    alternates: {
      canonical: `${SITE_URL}/category/${page.slug}`,
    },
    openGraph: {
      title: page.meta_title,
      description: page.meta_description,
      url: `${SITE_URL}/category/${page.slug}`,
      siteName: 'JobMeter',
      type: 'article',
      modifiedTime: page.updated_at,
    },
    twitter: {
      card: 'summary_large_image',
      title: page.meta_title,
      description: page.meta_description,
    },
  };
}

// ─── Structured data ──────────────────────────────────────────────────────────

function buildFAQSchema(faqs: FAQRow[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

function jobUrl(j: any): string {
  const c = j.country?.[0];
  return c ? `${SITE_URL}/jobs/${getCountrySlug(c)}/${j.slug}` : `${SITE_URL}/jobs/${j.slug}`;
}

// The page lists real jobs, so describe it as a list of them (each job has its
// own page with its own JobPosting markup).
function buildItemListSchema(page: CategoryJobPage, jobs: any[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: page.h1,
    url: `${SITE_URL}/category/${page.slug}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: jobs.length,
      itemListElement: jobs.slice(0, 20).map((j, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: jobUrl(j),
        name: j.title,
      })),
    },
  };
}

function buildBreadcrumbSchema(page: CategoryJobPage) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: SITE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Categories',
        item: `${SITE_URL}/category`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: page.h1,
        item: `${SITE_URL}/category/${page.slug}`,
      },
    ],
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function CategoryPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const loaded = await loadPage(params.slug);
  if (!loaded) notFound();
  const { page, jobs, related } = loaded;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildBreadcrumbSchema(page)),
        }}
      />
      {page.faq_json?.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildFAQSchema(page.faq_json)),
          }}
        />
      )}

      {jobs && jobs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(buildItemListSchema(page, jobs)) }}
        />
      )}

      <CategoryPageClient page={page} initialJobs={jobs} initialRelated={related} />
    </>
  );
}

// ISR — revalidate every 6 hours
export const revalidate = 21600;
