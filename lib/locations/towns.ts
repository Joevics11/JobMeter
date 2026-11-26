// lib/locations/towns.ts
// Town naming for location pages. Towns are NOT merged by LGA or neighbourhood
// ("Lekki", "Ajah", "Victoria Island" and "Ikoyi" are separate places). Only
// genuine alternative spellings of the same place are folded together.

export const TOWN_ALIASES: Record<string, string[]> = {
  // canonical : other spellings seen in the jobs data
  'Victoria Island': ['VI'],
  'Festac': ['Festac Town'],
  'Benin City': ['Benin'],
  'Gwarinpa': ['Gwarimpa'],
  'Ibeju-Lekki': ['Ibeju Lekki'],
  'Amuwo-Odofin': ['Amuwo', 'Amuwo Odofin'],
};

/** Every spelling to match in the jobs table for a canonical town name. */
export function townVariants(canonical: string): string[] {
  return [canonical, ...(TOWN_ALIASES[canonical] ?? [])];
}

/**
 * Labels that are really a whole state/city-region. They get role pages only
 * ("Sales jobs in Lagos"), never a plain "Jobs in Lagos" page.
 */
export const STATE_LEVEL_LABELS = new Set(['Lagos', 'Abuja', 'FCT']);

/**
 * UAE / Saudi / Qatar big cities get role pages only ("Engineering jobs in
 * Dubai"). Smaller or remote towns can have a plain "Jobs in <town>" page.
 */
export const MAJOR_GULF_CITIES = new Set(['Dubai', 'Abu Dhabi', 'Sharjah', 'Riyadh', 'Jeddah', 'Doha']);

export type PageKind = 'town' | 'role_state' | 'role_town';

export function isPlainTownAllowed(country: string, town: string): boolean {
  if (STATE_LEVEL_LABELS.has(town)) return false;
  if (country !== 'Nigeria' && MAJOR_GULF_CITIES.has(town)) return false;
  return true;
}

export function slugifyPart(s: string): string {
  return s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
