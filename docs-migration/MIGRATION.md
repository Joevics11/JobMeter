# Vercel -> Cloudflare migration (Joevics11/JobMeter)

Live site stays on Vercel (joevics9/jobmeter) until each wave is verified.
Worker: `jobmeter-web` (see wrangler.jsonc). R2 cache bucket: `jobmeter-web-opennext-cache`.

## How a wave goes live
Same domain, routed by path. Only the paths listed in a wave are sent to the Worker
(Cloudflare route patterns on www.jobmeter.app); everything else still reaches Vercel.
Rollback = delete the wave's route patterns; traffic returns to Vercel immediately.

Because both builds serve `/_next/static`, the Worker build for waves uses
`ASSET_PREFIX=https://cf-assets.jobmeter.app` (custom domain on the Worker). Remove it at final cutover.
`/api/*` stays on Vercel during waves 1-2, so relative fetches like `/api/gemini/grade` keep working.

## Wave 1A: static pages (no data, no auth)
Routes (exact + subpaths):
- /about, /disclaimer, /terms-of-service, /privacy-policy, /docs, /rates, /resource
- /contact, /volunteer  (client-side Supabase insert only)
- /salary/*  (data from lib, generateStaticParams)
- Pure calculators under /tools/*: bahrain-bahrainisation-calculator, bahrain-cpr-cost-calculator,
  bahrain-gratuity-calculator, certification-roadmap, cost-of-living, education-equivalency-checker,
  gcc-comparison, ielts-checker, iqama-cost-calculator, job-offer-evaluator,
  kuwait-civil-id-cost-calculator, kuwait-dependent-fee-calculator, kuwait-indemnity-calculator,
  kuwait-kuwaitization-calculator, nitaqat-checker, noc-job-change-checker, oman-eosb-calculator,
  oman-omanisation-calculator, oman-resident-card-cost-calculator, paye-calculator,
  profession-country-match, qatar-gratuity-calculator, qatar-qatarization-calculator,
  qatar-qid-cost-calculator, relocation-budget-planner, remittance-estimator, role-finder,
  salary-benchmark, saudi-dependent-levy, saudi-eosb-calculator, saudi-profession-classifier,
  saudi-visa-calculator, take-home-pay-calculator, uae-gratuity-calculator, uae-job-seeker-visa,
  ats-review (landing only; sessions later)

## Wave 1B: tools that read Supabase or the jobs-api Worker from the browser
accommodation-finder, career, entry-level-finder, graduate-trainee-finder, internship-finder,
keyword-checker, nysc-finder, remote-jobs-finder, scam-checker, visa-finder
(Browser calls to jobs-api need the staging/production origin allowed in its CORS list.)

## Wave 1C: tools that call /api/* (API stays on Vercel for now)
document-generator (/api/documents/*), quiz (/api/gemini/grade), interview, ats-review/[sessionId]

## Later waves
2: blog, home, category, company, /jobs (job detail needs a cached `/job?slug=` endpoint in jobs-api)
3: dashboard, cv, cv-templates, cover-letter-templates, apply, onboarding, submit, admin, /api/*
Final: remove ASSET_PREFIX, move the apex/www to the Worker, turn AdSense on, keep Vercel as fallback 1-2 weeks.

## Wave 1 checks (run on workers.dev staging, then again after routing)
- Every wave route returns 200 and the same HTML title/meta/canonical as production
- JSON-LD and sitemap entries unchanged; no new noindex
- Fonts and CSS load (no CORS errors in console); no /_next/static 404s
- Login state still shows in the header (Supabase session is per-origin; same origin = shared)
- Contact/volunteer forms submit; calculators produce same numbers
- AdSense stays OFF on staging; check ads.txt after cutover
- public/sw.js is network-first, so mixed origins are fine, but bump CACHE_NAME if pages look stale
