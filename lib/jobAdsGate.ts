'use client';

// Per-job ad gate.
// Each job detail page counts its own views in Supabase (track_job_view). When THAT job goes over
// its hourly or daily limit, ads are switched off for that job only. Limits live in the
// public.job_ad_limits table (currently 200 views/hour, 1000 views/day, UTC).
//
// The browser talks to Supabase directly (same pattern as BlogViewTracker), so this adds
// nothing to Vercel usage.
//
// States:  'none'    = not on a job page
//          'pending' = on a job page, waiting for the answer (no ads yet)
//          'on'      = ads allowed for this job
//          'off'     = over the limit, lookup failed, or unknown job -> no ads

import { useEffect, useSyncExternalStore } from 'react';

export type JobAdsState = 'none' | 'pending' | 'on' | 'off';

let state: JobAdsState = 'none';
const listeners = new Set<() => void>();

function setState(next: JobAdsState) {
  if (state === next) return;
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current ad state for the job page being viewed. Safe to use anywhere (e.g. the layout). */
export function useJobAdsState(): JobAdsState {
  return useSyncExternalStore(subscribe, () => state, () => 'none' as JobAdsState);
}

const LOOKUP_TIMEOUT_MS = 4000;

/**
 * Call once from the job detail page. Counts the view (once per browser session per job),
 * then returns whether ads are allowed for this job.
 */
export function useJobViewTracker(slug: string | null | undefined): JobAdsState {
  useEffect(() => {
    let cancelled = false;

    if (!slug) {
      setState('off'); // no slug -> can't count -> fail closed
      return () => setState('none');
    }

    setState('pending');

    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const key = `jv:${slug}`;

    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(key) === '1';
    } catch {
      // sessionStorage unavailable — treat as not counted
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

    fetch(`${SUPABASE_URL}/rest/v1/rpc/track_job_view`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY as string,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      // Refreshing / revisiting in the same session re-checks the answer but does not count again.
      body: JSON.stringify({ p_job_slug: slug, p_count_view: !alreadyCounted }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (cancelled) return;
        try {
          sessionStorage.setItem(key, '1');
        } catch {}
        setState(data && data.ads_allowed === true ? 'on' : 'off');
      })
      .catch(() => {
        if (!cancelled) setState('off'); // fail closed
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
      setState('none');
    };
  }, [slug]);

  return useJobAdsState();
}
