// lib/locations/fetchJobs.ts
// Server-side job lookup for a location page, so the matched jobs are in the
// HTML Google fetches (the old page loaded every job in the browser).
//
// Matching happens in Postgres (public.location_jobs) so the page and the
// eligibility counts use the exact same rules. Expired jobs are kept: active
// jobs come first, then the newest expired ones, so a visitor who lands on a
// closed listing can still see live alternatives.

import { FAMILY_BY_KEY } from './roleFamilies';
import { townVariants } from './towns';

export interface LocationFilters {
  country: string | null;
  state: string | null;
  town: string | null;
  role: string | null; // role family key, or a free-text term for legacy pages
}

export interface LocationJobs {
  jobs: any[];        // active first, then expired
  activeCount: number;
}

const ACTIVE_CAP = 200;
const EXPIRED_CAP = 150;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Arguments for public.location_jobs. Exported for tests. */
export function rpcArgs(f: LocationFilters, activeCap = ACTIVE_CAP, oldCap = EXPIRED_CAP) {
  const fam = f.role ? FAMILY_BY_KEY[f.role] : undefined;
  return {
    p_country: f.country,
    p_state: f.town ? null : f.state,
    p_towns: f.town ? townVariants(f.town) : null,
    p_inc: fam ? fam.include : f.role ? escapeRegex(f.role.toLowerCase()) : null,
    p_exc: fam?.exclude ?? null,
    p_active_cap: activeCap,
    p_old_cap: oldCap,
  };
}

/** null = the lookup itself failed (distinct from a successful lookup with zero jobs). */
async function callRpc(args: ReturnType<typeof rpcArgs>): Promise<LocationJobs | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/location_jobs`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      cache: 'no-store', // the page itself is ISR-cached; avoid double caching
    });
    if (!res.ok) return null;
    const data = await res.json();
    return { jobs: Array.isArray(data?.jobs) ? data.jobs : [], activeCount: Number(data?.active_count ?? 0) };
  } catch {
    return null;
  }
}

/** null when the lookup failed, so callers can fall back instead of showing an empty page. */
export function fetchLocationJobs(f: LocationFilters): Promise<LocationJobs | null> {
  return callRpc(rpcArgs(f));
}

/** A few recent active jobs from the same country, for "you might also like". */
export async function fetchRelatedJobs(country: string | null, excludeIds: Set<string>, limit = 6): Promise<any[]> {
  const res = await callRpc(rpcArgs({ country, state: null, town: null, role: null }, limit + 12, 0));
  return (res?.jobs ?? []).filter((j) => !excludeIds.has(j.id)).slice(0, limit);
}
