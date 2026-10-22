// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
// RATE LIMITER DISABLED (Vercel usage): imports commented out so the Redis
// client never loads in middleware. To re-enable, uncomment these, the
// constants below, and the block inside middleware().
// import { safeLimit, getClientIp, RATE_LIMIT_ENFORCE } from '@/lib/rate-limit';
// import { claimsToBeCrawler, getCachedCrawlerRanges } from '@/lib/crawler-allowlist';
// import { decideRateLimitAction } from '@/lib/rate-limit-decision';
// import { bumpLocalHits } from '@/lib/local-hit-counter';

const BLOCKED_COUNTRIES = new Set(['SG']);

// (limiter disabled) Redis was only consulted once an IP exceeded LOCAL_TRIGGER
// requests to one instance within LOCAL_WINDOW_MS.
// const LOCAL_TRIGGER = Number(process.env.RATE_LIMIT_LOCAL_TRIGGER ?? 20);
// const LOCAL_WINDOW_MS = Number(process.env.RATE_LIMIT_LOCAL_WINDOW_MS ?? 60_000);

// Matches a valid job/country slug segment: lowercase letters, numbers, and
// hyphens only. Real slugs on this site never contain "://", "www.", "tel:",
// "@", spaces, or dots — those only show up when a scraper mechanically
// follows every href it parsed out of a rendered page (external profile
// links, mailto/tel links) instead of only following real internal links.
const VALID_SLUG_SEGMENT = /^[a-z0-9-]+$/;

// Known link-preview / unfurl bots (Facebook/Twitter/LinkedIn/WhatsApp/etc).
// IMPORTANT: these must NEVER be blocked. Blocking them doesn't stop a "fake
// visitor" — these bots ARE the mechanism that fetches the page to build the
// preview card when a job link is shared. A previous version of this file
// 403'd them here, which broke every social share sitewide ("preview
// unavailable"). Left as a comment as a guardrail against re-adding it.

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  // const userAgent = request.headers.get('user-agent') || '';

  // Reject obviously scraped/malformed job paths before any other check,
  // DB lookup, or rendering work happens — cheapest possible exit. Real
  // slugs are always [a-z0-9-]; a scraper mechanically following every href
  // it parsed out of a rendered page produces paths like
  // /jobs/nigeria/www.linkedin.com/in/... or /jobs/tel:0915..., which this
  // catches with zero false positives against legitimate traffic.
  if (pathname.startsWith('/jobs/')) {
    const segments = pathname.slice('/jobs/'.length).split('/').filter(Boolean);
    for (const segment of segments) {
      if (!VALID_SLUG_SEGMENT.test(segment)) {
        return new NextResponse('Not Found', { status: 404 });
      }
    }
  }

  // The site now sits behind Cloudflare's proxy, which means Vercel only ever
  // sees Cloudflare's own edge IP as the "client" — x-vercel-ip-country would
  // reflect whichever Cloudflare datacenter routed the request, not the real
  // visitor's country. Cloudflare adds its own header with the true visitor
  // country before forwarding to the origin; use that instead.
  const country = request.headers.get('cf-ipcountry') || request.headers.get('x-vercel-ip-country') || 'unknown';
  // ---- RATE LIMITER DISABLED (commented out to stop Vercel usage) ----
  // No Redis, no crawler-list read, no per-IP counting, no awaits.
  // Original code kept below for easy re-enabling.
  // const ip = getClientIp(request);

  // // Cloudflare sits in front of Vercel and already runs Bot Fight Mode + its
  // // own verified-bot allowlist + ASN/country rules, so most junk never
  // // reaches here at all. This is a second layer for whatever gets through —
  // // scrapers hammering individual job/company pages faster than a human
  // // could, from an IP Cloudflare didn't flag.
  // // Tripwire: count this IP in memory first. Below the trigger, no Redis read
  // // (limiter OR crawler list) happens at all — the request is allowed
  // // immediately, unless the visitor is from a blocked country.
  // const now = Date.now();
  // const bucket = pathname.startsWith('/company') ? 'company' : 'jobs';
  // const localHits = ip === 'unknown' ? 0 : bumpLocalHits(`${ip}:${bucket}`, now, LOCAL_WINDOW_MS);
  // const blockedCountry = BLOCKED_COUNTRIES.has(country) && pathname.startsWith('/jobs');

  // if (!blockedCountry && localHits <= LOCAL_TRIGGER) {
  //   return NextResponse.next();
  // }

  // const action = await decideRateLimitAction({
  //   pathname,
  //   country,
  //   ip,
  //   userAgent,
  //   blockedCountries: BLOCKED_COUNTRIES,
  //   now,
  //   rateLimitEnforce: RATE_LIMIT_ENFORCE,
  //   // Only reached for IPs past the tripwire. The verified-crawler check lives
  //   // here so Googlebot/Bingbot bursts still bypass the limiter, but the Redis
  //   // read for the CIDR list only happens for already-suspicious traffic.
  //   crawlerRanges: claimsToBeCrawler(userAgent) ? await getCachedCrawlerRanges() : [],
  //   runLimiter: () => safeLimit(`${ip}:${bucket}`),
  // });

  // switch (action.type) {
  //   case 'blocked-country':
  //     return new NextResponse('Access Denied', { status: 403 });

  //   case 'allow':
  //     return NextResponse.next();

  //   case 'shadow-log':
  //     // Watch these logs for a few days before flipping RATE_LIMIT_MODE=enforce.
  //     console.log(
  //       `[rate-limit shadow] would block ip=${action.ip} path=${action.pathname} limit=${action.limit} remaining=${action.remaining}`
  //     );
  //     return NextResponse.next();

  //   case 'rate-limited':
  //     return new NextResponse('Too Many Requests', {
  //       status: 429,
  //       headers: {
  //         'Retry-After': String(action.retryAfterSeconds),
  //         'X-RateLimit-Limit': String(action.limit),
  //         'X-RateLimit-Remaining': '0',
  //       },
  //     });
  // }

  // Only checks left run instantly with no network call: the Singapore block.
  if (BLOCKED_COUNTRIES.has(country) && pathname.startsWith('/jobs')) {
    return new NextResponse('Access Denied', { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Job detail pages only (/jobs/<slug>, /jobs/<country>/<slug>). The bare /jobs list is
    // a static page (app/jobs/page.tsx) and must NOT invoke middleware. /company was only
    // used by the rate limiter, so it no longer invokes middleware at all.
    '/jobs/:path+',
  ],
};
