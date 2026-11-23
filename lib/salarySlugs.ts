// lib/salarySlugs.ts
// URL slugs for /salary/[role]/[country]. Pure and dependency-free so the page,
// the hub, the sitemap and the tests all agree on what a valid slug is.
//
// Adding a country later = one entry in SALARY_COUNTRIES (and, if you want the
// researched-figures block, a matching entry in GCC_SALARY_DATA). Nothing is
// indexed until a salary_pages row exists for it with real content.

import { ALL_ROLES } from './salaryData';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, '')            // "FP&A" -> "fpa"
    .replace(/[^a-z0-9]+/g, '-')  // "(iOS/Android)" -> "-ios-android-"
    .replace(/^-+|-+$/g, '');
}

export interface SalaryCountry {
  slug: string;
  /** Key used in GCC_SALARY_DATA, if figures exist for this country. */
  dataKey: string | null;
  name: string;
  flag: string;
}

export const SALARY_COUNTRIES: SalaryCountry[] = [
  { slug: 'uae', dataKey: 'UAE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { slug: 'saudi-arabia', dataKey: 'Saudi Arabia', name: 'Saudi Arabia', flag: '🇸🇦' },
  { slug: 'qatar', dataKey: 'Qatar', name: 'Qatar', flag: '🇶🇦' },
  { slug: 'kuwait', dataKey: 'Kuwait', name: 'Kuwait', flag: '🇰🇼' },
  { slug: 'bahrain', dataKey: 'Bahrain', name: 'Bahrain', flag: '🇧🇭' },
  { slug: 'oman', dataKey: 'Oman', name: 'Oman', flag: '🇴🇲' },
];

export const COUNTRY_BY_SLUG: Record<string, SalaryCountry> = Object.fromEntries(
  SALARY_COUNTRIES.map((c) => [c.slug, c])
);

export interface SalaryRole {
  slug: string;
  name: string;
}

export const SALARY_ROLES: SalaryRole[] = ALL_ROLES.map((name) => ({ name, slug: slugify(name) }));

export const ROLE_BY_SLUG: Record<string, SalaryRole> = Object.fromEntries(
  SALARY_ROLES.map((r) => [r.slug, r])
);

export function salaryPath(roleSlug: string, countrySlug: string): string {
  return `/salary/${roleSlug}/${countrySlug}`;
}
