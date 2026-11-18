import React from 'react';
import { Metadata } from 'next';
import { COMPANIES } from '@/lib/quizCompanies';
import CompanyCard from './CompanyCard';
import { theme } from '@/lib/theme';
import AdUnit from '@/components/ads/AdUnit';
import QuizBreadcrumb from '@/components/quiz/QuizBreadcrumb';
import RelatedToolsStrip from '@/components/tools/RelatedToolsStrip';
import { getCompaniesWithQuestions } from '@/lib/quizServer';

export const revalidate = 86400;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.jobmeter.app';

export const metadata: Metadata = {
  title: 'Free Aptitude Test Practice: Nigerian Banks, Big 4 & More | JobMeter',
  description: 'Free aptitude test practice with answers and explanations for KPMG, Deloitte, EY, First Bank, Access Bank, ExxonMobil, Dragnet, GMAT and more. Timed objective questions, no payment needed.',
  keywords: ['aptitude test practice', 'aptitude test questions and answers', 'Deloitte aptitude test', 'EY aptitude test', 'First Bank aptitude test', 'Dragnet assessment', 'graduate trainee assessment', 'online aptitude test Nigeria'],
  alternates: { canonical: `${siteUrl}/tools/quiz` },
};

const faqs = [
  {
    q: 'What is an aptitude test for a job interview?',
    a: "An aptitude test is a timed assessment employers use to screen candidates on numerical, verbal and logical reasoning, and sometimes situational judgment. Banks, accounting firms and oil and gas companies commonly use them for graduate and entry-level recruitment.",
  },
  {
    q: 'Are the practice questions free?',
    a: 'Yes. The objective multiple-choice practice is free and needs no account or sign-in. AI-graded theory practice requires an account and uses a credit, and is being rolled out company by company.',
  },
  {
    q: 'Which companies can I practice for?',
    a: "We currently have question banks for KPMG, Deloitte, EY, ExxonMobil, First Bank, Access Bank, Dragnet, CAT, GMAT and general aptitude. More companies, including PwC, GT Bank, UBA, Zenith Bank and NNPC, are being added.",
  },
  {
    q: 'How many questions are in each test?',
    a: 'Choose a Quick Sprint of 10 questions or a Standard test of 20 questions, with an optional countdown timer. You can focus on one section or take a mixed set.',
  },
  {
    q: 'Are these the real company test questions?',
    a: 'No. The questions are practice material written in the style of each company’s assessment. JobMeter is independent and is not affiliated with any company listed.',
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};

const webAppSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'JobMeter Aptitude Test Practice',
  url: `${siteUrl}/tools/quiz`,
  description: 'Free timed aptitude test practice with answers and explanations for Nigerian banks, the Big 4, oil and gas companies and more.',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  featureList: [
    'Free objective multiple-choice practice',
    '10 or 20 question tests with optional timer',
    'Answers with explanations',
    'Section-based practice',
  ],
  audience: { '@type': 'Audience', audienceType: 'Graduate trainees, job seekers, recruitment candidates' },
};

export default async function QuizPage() {
  const available = new Set(await getCompaniesWithQuestions());
  // Companies with questions first, "coming soon" ones after.
  const ordered = [...COMPANIES].sort((a, b) => Number(available.has(b)) - Number(available.has(a)));
  const companyNodes = ordered.map((company) => (
    <CompanyCard key={company} company={company} comingSoon={!available.has(company)} />
  ));

  return (
    <>
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }}
      />

      <div className="min-h-screen" style={{ backgroundColor: theme.colors.background.muted }}>
        <QuizBreadcrumb items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Quiz Platform', href: '/tools/quiz' },
        ]} />
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <div
          className="pt-12 pb-10 px-6"
          style={{ backgroundColor: theme.colors.primary.DEFAULT }}
        >
          <div className="max-w-4xl mx-auto">
            <h1 className="text-3xl md:text-4xl font-bold mb-3" style={{ color: theme.colors.text.light }}>
              Free Aptitude Test Practice Questions &amp; Answers
            </h1>
            <p className="text-lg" style={{ color: theme.colors.text.light }}>
              Timed practice for bank, Big 4 and oil &amp; gas recruitment tests
            </p>
          </div>
        </div>

        {/* ── Main content + Desktop sidebar ───────────────────────────── */}
        <div className="max-w-screen-xl mx-auto px-4 md:px-6 py-6 flex gap-6 items-start">

          {/* ── Left: main content ──────────────────────────────────────── */}
          <div className="flex-1 min-w-0 max-w-4xl">

            {/* How it works */}
            <div className="bg-white rounded-xl p-4 mb-6" style={{ border: `1px solid ${theme.colors.border.DEFAULT}` }}>
              <h2 className="font-semibold text-gray-900 mb-3">How it works</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-gray-600">
                <div><strong>Objective:</strong> 10 or 20 multiple choice, free</div>
                <div><strong>Timer:</strong> optional countdown</div>
                <div><strong>Theory:</strong> AI-graded, coming soon</div>
              </div>
            </div>

            {/* ── Ad 1: After How It Works ── */}
            <div className="mb-6">
              <AdUnit slot="5285566285" format="auto" />
            </div>

            {/* Select Company heading */}
            <div className="mb-4">
              <h2 className="text-lg font-bold text-gray-900">Select a Company</h2>
            </div>

            {/* Company Cards Grid — NO ADS IN BETWEEN */}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {companyNodes}
            </div>

            <RelatedToolsStrip />

            {/* ── Ad 2: After Company Cards ── */}
            <div className="mt-8 mb-6">
              <AdUnit slot="9639744264" format="auto" />
            </div>

            <p className="text-xs text-gray-500 text-center mt-2 mb-6">
              <b>Disclaimer:</b> This quiz is for educational purposes only. JobMeter has no affiliation to any company.
            </p>

            {/* Continue Prepping — cross-cluster links out of the Quiz
                cluster entirely, since the "Related Tools" section below
                only links within /tools/*. */}
            <div className="flex flex-wrap gap-2 mb-8">
              <a href="/jobs" className="inline-flex items-center px-3 py-1.5 rounded-full border border-gray-200 text-xs font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all">
                Browse jobs
              </a>
              <a href="/cv-templates" className="inline-flex items-center px-3 py-1.5 rounded-full border border-gray-200 text-xs font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all">
                Free CV templates
              </a>
              <a href="/documents" className="inline-flex items-center px-3 py-1.5 rounded-full border border-gray-200 text-xs font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all">
                Document templates
              </a>
              <a href="/blog" className="inline-flex items-center px-3 py-1.5 rounded-full border border-gray-200 text-xs font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 transition-all">
                Career blog
              </a>
            </div>

            {/* Related Tools */}
            <div className="border-t border-gray-200 pt-8 mb-8">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Related Tools</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { title: 'CV Keyword Checker', description: 'Check keyword match between your CV and job descriptions', color: '#10B981', route: '/tools/keyword-checker' },
                  { title: 'ATS CV Review', description: 'Optimize your CV for ATS systems before applying', color: '#8B5CF6', route: '/tools/ats-review' },
                  { title: 'Career Coach', description: 'Get personalized career guidance and advice', color: '#F59E0B', route: '/tools/career' },
                  { title: 'Role Finder', description: 'Discover new career paths based on your skills', color: '#06B6D4', route: '/tools/role-finder' },
                  { title: 'Job Scam Checker', description: 'Search reported scam companies and recruiters', color: '#EF4444', route: '/tools/scam-checker' },
                ].map(tool => (
                  <a key={tool.title} href={tool.route} className="flex items-start gap-3 p-4 border border-gray-200 rounded-xl hover:shadow-md hover:border-gray-300 transition-all group">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tool.color + '1A' }}>
                      <span className="text-lg font-bold" style={{ color: tool.color }}>→</span>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm group-hover:text-blue-600 transition-colors">{tool.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5 leading-snug">{tool.description}</p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* ── Right: Desktop sidebar ads ──────────────────────────────── */}
          <aside className="hidden lg:flex flex-col gap-6 w-[300px] shrink-0 sticky top-20">
            <AdUnit slot="9918945860" format="auto" style={{ display: 'block', width: '300px', minHeight: '250px' }} />
            <AdUnit slot="3186016550" format="auto" style={{ display: 'block', width: '300px', minHeight: '250px' }} />
          </aside>
        </div>

        {/* ── SEO Content ──────────────────────────────────────────────── */}
        <div className="bg-white border-t border-gray-200">
          <div className="max-w-4xl mx-auto px-4 md:px-6 py-12">
            <div className="prose prose-sm max-w-none text-gray-600">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Aptitude Test Practice for Recruitment Assessments
              </h2>
              <p className="mb-6">
                Employers in banking, accounting, and oil and gas routinely screen graduates with timed <strong>aptitude tests</strong>. This page gives you free <strong>aptitude test questions and answers</strong> in the style of those assessments, so you can build speed and accuracy before the real test. Pick a company above, choose a 10 or 20 question practice, and review the explanation for every answer.
              </p>

              <h3 className="text-xl font-bold text-gray-900 mt-8 mb-3">What the tests usually cover</h3>
              <p className="mb-6">
                Most recruitment assessments combine numerical reasoning (percentages, ratios, charts), verbal reasoning, and logical or abstract reasoning. Some, like the Dragnet and SHL-style tests used by Nigerian employers, add situational judgment. Practicing under a timer matters because speed is usually the hardest part.
              </p>

              <h3 className="text-xl font-bold text-gray-900 mt-8 mb-3">Companies available now</h3>
              <p className="mb-6">
                Practice banks are live for <strong>KPMG</strong>, <strong>Deloitte</strong>, <strong>EY</strong>, <strong>ExxonMobil</strong>, <strong>First Bank</strong>, <strong>Access Bank</strong>, <strong>Dragnet</strong>, <strong>CAT</strong>, <strong>GMAT</strong> and a <strong>general aptitude</strong> set. Pages for PwC, GT Bank, UBA, Zenith Bank, NNPC and others are listed and will open as their questions are added.
              </p>

              <h3 className="text-xl font-bold text-gray-900 mt-8 mb-3">How to prepare</h3>
              <p className="mb-2"><strong>Practice a little every day.</strong> Short daily sessions in the two to three weeks before your test work better than one long session.</p>
              <p className="mb-2"><strong>Time yourself from the start.</strong> Untimed practice builds false confidence, so switch the countdown on early.</p>
              <p className="mb-2"><strong>Review every error.</strong> Read the explanation, not just the correct option, so you spot the pattern you missed.</p>
              <p className="mb-6"><strong>Mix sections.</strong> Take mixed sets as the test day gets closer to build stamina across question types.</p>
            </div>

            {/* Visible FAQ — matches the FAQPage schema exactly */}
            <div className="mt-10 pt-8 border-t border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
              <div className="space-y-4">
                {faqs.map((f) => (
                  <div key={f.q}>
                    <h3 className="font-semibold text-gray-900 text-base mb-1">{f.q}</h3>
                    <p className="text-sm text-gray-600">{f.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

    </>
  );
}