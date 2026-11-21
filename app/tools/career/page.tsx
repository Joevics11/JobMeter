import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';
import CareerClient from './CareerClient';

// Server wrapper so the tool can export metadata (the UI and on-page SEO
// content/JSON-LD live in CareerClient.tsx, still server-rendered).

const url = `${SITE_URL}/tools/career`;
const title = 'AI Career Coach: Career Path & Skill Gap Analysis';
const description =
  'Get a personalized career path, skill gap analysis and development tips from an AI career coach, based on your profile and goals.';

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    'ai career coach', 'career path recommendations', 'skill gap analysis', 'career coach online',
    'career change advice', 'career development plan', 'career coach ai',
  ],
  alternates: { canonical: url },
  openGraph: { title, description, url, type: 'website' },
  twitter: { card: 'summary_large_image', title, description },
};

export default function CareerPage() {
  return <CareerClient />;
}
