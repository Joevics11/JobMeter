import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';
import ATSReviewClient from './ATSReviewClient';

// This page used to be one big 'use client' file, which cannot export
// metadata — so the tool had no title, description or canonical of its own.
// The interactive UI and the on-page SEO content/JSON-LD live in
// ATSReviewClient.tsx (still server-rendered); this wrapper supplies metadata.

const url = `${SITE_URL}/tools/ats-review`;
const title = 'Free ATS Resume Checker: Instant CV Score';
const description =
  'Check your CV against applicant tracking systems. Get a score out of 100, keyword gaps and formatting fixes in under a minute. Free with a JobMeter account.';

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    'ats resume checker', 'free ats checker', 'ats cv review', 'resume score checker',
    'ats keyword scanner', 'cv checker', 'resume keyword checker', 'check resume for ats',
  ],
  alternates: { canonical: url },
  openGraph: { title, description, url, type: 'website' },
  twitter: { card: 'summary_large_image', title, description },
};

export default function ATSReviewPage() {
  return <ATSReviewClient />;
}
