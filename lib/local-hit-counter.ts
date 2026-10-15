// Per-instance, in-memory hit counter. Used by middleware as a free "tripwire"
// BEFORE any Redis call: normal visitors never get near the threshold, so they
// never cost a Redis round trip (and never keep the function open waiting on
// one). Only an IP that is clearly hammering escalates to the Redis limiter.
//
// Counts are per server instance, not global — that's fine for a tripwire.
// Cloudflare is the hard, global backstop.

interface Entry {
  count: number;
  resetAt: number;
}

const MAX_ENTRIES = 5000;
const hits = new Map<string, Entry>();

/** Records one hit for `key` and returns how many hits it has in the current window. */
export function bumpLocalHits(key: string, now: number, windowMs: number): number {
  const existing = hits.get(key);
  if (existing && now < existing.resetAt) {
    existing.count += 1;
    return existing.count;
  }

  // Keep memory bounded: drop expired entries first; if still huge, reset.
  if (hits.size >= MAX_ENTRIES) {
    for (const [k, v] of hits) {
      if (now >= v.resetAt) hits.delete(k);
    }
    if (hits.size >= MAX_ENTRIES) hits.clear();
  }

  hits.set(key, { count: 1, resetAt: now + windowMs });
  return 1;
}

/** Test helper. */
export function _resetLocalHits(): void {
  hits.clear();
}
