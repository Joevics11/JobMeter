import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';
import InterviewClient from './InterviewClient';

// Server wrapper so the tool can export metadata (the UI and on-page SEO
// content/JSON-LD live in InterviewClient.tsx, still server-rendered).

const url = `${SITE_URL}/tools/interview`;
const title = 'AI Interview Practice: Free Mock Interviews';
const description =
  'Practice job interviews for any role with an AI interviewer. Answer by audio or text and get instant, detailed feedback on every answer.';

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    'ai interview practice', 'mock interview', 'interview practice online', 'free mock interview',
    'interview questions and answers', 'ai interview coach', 'practice job interview',
  ],
  alternates: { canonical: url },
  openGraph: { title, description, url, type: 'website' },
  twitter: { card: 'summary_large_image', title, description },
};

export default function InterviewPage() {
  return <InterviewClient />;
}
