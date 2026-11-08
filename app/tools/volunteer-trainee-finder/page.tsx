import React, { Suspense } from 'react';
import { theme } from '@/lib/theme';
import { HeartHandshake, ShieldCheck, MousePointerClick, Award, Megaphone } from 'lucide-react';
import { VolunteerTraineeFinderClient } from './VolunteerTraineeFinderClient';

export const revalidate = 3600;

export const metadata = {
  title: 'Volunteer & Trainee Opportunities — Non-Paid Listings | Jobmeter',
  description:
    'Find volunteer and trainee opportunities posted directly by organisations on Jobmeter. Non-paid listings to build experience, apply in-app.',
};

const FAQ = [
  {
    q: 'Are these listings paid?',
    a: 'No. Volunteer and trainee listings on this page are non-paid. Some organisations offer a small allowance, a certificate or mentorship, and the listing says so when they do. Looking for paid roles? Browse the main jobs list.',
  },
  {
    q: 'How do I apply?',
    a: 'Every listing here is applied for directly on Jobmeter. There are no external links, emails or phone numbers, so your application and the organisation\'s replies stay in one place.',
  },
  {
    q: 'Should I ever pay to apply?',
    a: 'No. A genuine volunteer or trainee listing never asks you to pay to apply, to be considered, or to start. If a listing asks for money, report it.',
  },
  {
    q: 'How do I post a listing?',
    a: 'Go to Post a Job, choose Volunteer or Trainee at the top of the form, and fill in the details. Volunteer and trainee listings are non-paid, so no salary is shown.',
  },
];

export default function VolunteerTraineeFinderPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: theme.colors.background.muted }}>
      {/* Header */}
      <div className="pt-12 pb-8 px-6" style={{ backgroundColor: theme.colors.primary.DEFAULT }}>
        <div className="max-w-7xl mx-auto">
          <a href="/tools" className="text-sm text-white/80 hover:text-white transition-colors self-start inline-block mb-2">
            ← Back to Tools
          </a>
          <div className="flex items-center gap-3 mb-2">
            <HeartHandshake size={32} color={theme.colors.text.light} />
            <h1 className="text-2xl font-bold" style={{ color: theme.colors.text.light }}>
              Volunteer &amp; Trainee Opportunities
            </h1>
          </div>
          <p className="text-sm" style={{ color: theme.colors.text.light }}>
            Non-paid opportunities posted directly by organisations — build experience, learn new skills and grow your network
          </p>
        </div>
      </div>

      {/* The idea, explained */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">What is this section?</h2>
          <p className="text-sm text-gray-600 mb-5 max-w-3xl">
            This is where organisations, NGOs, startups and training providers post volunteer roles and trainee programmes.
            These listings are <strong>non-paid</strong>: they are about experience, skills and references rather than a salary.
            Everything happens on Jobmeter, from posting to applying.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <HeartHandshake size={16} className="text-orange-600" />
              </div>
              <p className="text-sm text-gray-600"><strong>Volunteer</strong> roles help a cause or organisation, usually part-time or short-term.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <Award size={16} className="text-orange-600" />
              </div>
              <p className="text-sm text-gray-600"><strong>Trainee</strong> listings are structured training. Some offer a certificate or a small allowance.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <MousePointerClick size={16} className="text-orange-600" />
              </div>
              <p className="text-sm text-gray-600"><strong>Apply in-app.</strong> No external links or emails. Apply and hear back on Jobmeter.</p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                <ShieldCheck size={16} className="text-orange-600" />
              </div>
              <p className="text-sm text-gray-600"><strong>Never pay to apply.</strong> A genuine listing will not ask you for money.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 md:px-6 py-6 max-w-7xl mx-auto">
        <Suspense fallback={<p className="text-sm text-gray-500 py-8 text-center">Loading listings...</p>}>
          <VolunteerTraineeFinderClient />
        </Suspense>

        {/* For organisations */}
        <div
          className="mt-8 bg-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-4"
          style={{ border: `1px solid ${theme.colors.border.DEFAULT}` }}
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
            <Megaphone size={20} className="text-blue-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-gray-900">Looking for volunteers or trainees?</h2>
            <p className="text-sm text-gray-600">
              Post a listing in minutes and receive applications on Jobmeter. Volunteer and trainee listings are non-paid, and you can
              feature a listing to reach more candidates.
            </p>
          </div>
          <a
            href="/submit"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white text-center"
            style={{ backgroundColor: theme.colors.primary.DEFAULT }}
          >
            Post a listing
          </a>
        </div>

        {/* FAQ */}
        <div className="mt-8 bg-white rounded-2xl p-6 md:p-10" style={{ border: `1px solid ${theme.colors.border.DEFAULT}` }}>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
          <div className="space-y-5">
            {FAQ.map(({ q, a }) => (
              <div key={q} className="border border-gray-200 rounded-xl p-4">
                <h3 className="font-semibold text-gray-900 mb-1">{q}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{a}</p>
              </div>
            ))}
          </div>
        </div>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                '@context': 'https://schema.org',
                '@type': 'WebPage',
                name: 'Volunteer & Trainee Opportunities | Jobmeter',
                description: metadata.description,
                url: 'https://www.jobmeter.app/tools/volunteer-trainee-finder',
                inLanguage: 'en',
                breadcrumb: {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.jobmeter.app' },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: 'https://www.jobmeter.app/tools' },
                    { '@type': 'ListItem', position: 3, name: 'Volunteer & Trainee Opportunities', item: 'https://www.jobmeter.app/tools/volunteer-trainee-finder' },
                  ],
                },
              },
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: FAQ.map(({ q, a }) => ({
                  '@type': 'Question',
                  name: q,
                  acceptedAnswer: { '@type': 'Answer', text: a },
                })),
              },
            ]),
          }}
        />
      </div>
    </div>
  );
}
