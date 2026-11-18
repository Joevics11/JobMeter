// 📁 app/tools/quiz/[company]/page.tsx
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CompanyQuizClient from './CompanyQuizClient';
import { COMPANIES, companyToSlug, slugToCompany } from '@/lib/quizCompanies';
import { quizSupabase } from '@/lib/quizSupabase';
import { getObjectiveCount, getSampleQuestions, getSections } from '@/lib/quizServer';
import AdUnit from '@/components/ads/AdUnit';
import QuizBreadcrumb from '@/components/quiz/QuizBreadcrumb';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.jobmeter.app';

// Daily revalidation so new questions added in Supabase appear (and flip a
// company from noindex to indexable) without a manual redeploy.
export const revalidate = 86400;

interface Props {
  params: Promise<{ company: string }>;
}

interface CompanyData {
  id?: string;
  name?: string;
  description?: string;
}

async function getCompanyData(companyName: string): Promise<CompanyData | null> {
  try {
    const { data } = await quizSupabase
      .from('quiz_companies')
      .select('*')
      .ilike('name', companyName)
      .single();
    return data;
  } catch {
    return null;
  }
}

// Strips the verbose suffixes so titles read "KPMG Aptitude Test" not
// "KPMG Assessment Practice Test Practice Questions".
function shortName(company: string): string {
  return company
    .replace(/ (Graduate Trainee )?(Recruitment )?(Aptitude |Ability )?(Assessment )?(Practice )?Test$/i, '')
    .replace(/ Recruitment$/i, '')
    .trim();
}

export async function generateStaticParams() {
  return COMPANIES.map((company) => ({ company: companyToSlug(company) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { company: slug } = await params;
  const company = slugToCompany(slug);
  if (!company) return {};

  const [companyData, count] = await Promise.all([getCompanyData(company), getObjectiveCount(company)]);
  const short = shortName(company);

  const description = companyData?.description
    ? companyData.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 158)
    : `Practice ${short} aptitude test questions and answers online. Free timed objective questions with explanations.`;

  return {
    title: `${short} Aptitude Test Questions and Answers (Free Practice) | JobMeter`,
    description,
    keywords: [
      `${short} aptitude test`,
      `${short} recruitment test`,
      `${short} past questions`,
      `${short} aptitude test questions and answers`,
    ],
    alternates: { canonical: `${siteUrl}/tools/quiz/${slug}` },
    // Pages with no questions yet are thin — keep them out of the index until
    // content is added (the daily revalidate will flip this automatically).
    robots: count > 0 ? { index: true, follow: true } : { index: false, follow: true },
  };
}

const OPTION_KEYS = ['a', 'b', 'c', 'd', 'e'] as const;

export default async function CompanyQuizPage({ params }: Props) {
  const { company: slug } = await params;
  const company = slugToCompany(slug);
  if (!company) notFound();

  const [companyData, objectiveCount, samples, sections] = await Promise.all([
    getCompanyData(company!),
    getObjectiveCount(company!),
    getSampleQuestions(company!, 4),
    getSections(company!),
  ]);
  const short = shortName(company!);

  const quizSchema = {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: `${short} Aptitude Test Practice`,
    about: short,
    description: `Practice aptitude test questions modeled on the ${short} recruitment assessment.`,
    numberOfQuestions: objectiveCount || undefined,
    isPartOf: {
      '@type': 'WebApplication',
      name: 'Quiz Platform — Aptitude Test Practice',
      url: `${siteUrl}/tools/quiz`,
    },
    educationalLevel: 'Graduate / Professional',
    provider: { '@type': 'Organization', name: 'JobMeter', url: siteUrl },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(quizSchema) }} />
      <QuizBreadcrumb
        items={[
          { name: 'Home', href: '/' },
          { name: 'Tools', href: '/tools' },
          { name: 'Quiz Platform', href: '/tools/quiz' },
          { name: company!, href: `/tools/quiz/${slug}` },
        ]}
      />

      <div className="flex gap-6 items-start max-w-screen-xl mx-auto">
        <div className="flex-1 min-w-0">
          <CompanyQuizClient company={company!} companyData={companyData} objectiveCount={objectiveCount} sections={sections} />

          {/* ── Server-rendered, crawlable content ─────────────────────── */}
          <div className="max-w-4xl mx-auto px-4 pb-12">
            {objectiveCount === 0 && (
              <div className="rounded-xl p-4 bg-amber-50 border border-amber-100 mb-8 text-sm text-amber-900">
                {short} practice questions are being added. Check back soon, or try another company below.
              </div>
            )}

            {samples.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-bold text-gray-900 mb-1">
                  Sample {short} Aptitude Test Questions and Answers
                </h2>
                <p className="text-sm text-gray-500 mb-4">
                  A preview of the {objectiveCount} free practice questions available for {short}.
                </p>
                <ol className="space-y-4 list-none p-0">
                  {samples.map((q, i) => (
                    <li key={q.id} className="bg-white rounded-xl p-5 border border-gray-100">
                      <h3 className="font-semibold text-gray-900 text-sm mb-3 whitespace-pre-line">
                        {i + 1}. {q.question_text}
                      </h3>
                      <ul className="space-y-1 text-sm text-gray-700 list-none p-0">
                        {OPTION_KEYS.map((k) => {
                          const text = q[`option_${k}` as keyof typeof q] as string | null;
                          return text ? (
                            <li key={k}>
                              <span className="font-semibold">{k.toUpperCase()}.</span> {text}
                            </li>
                          ) : null;
                        })}
                      </ul>
                      <details className="mt-3 text-sm">
                        <summary className="cursor-pointer font-semibold text-blue-600">Show answer</summary>
                        <p className="mt-2 text-gray-700">
                          <strong>Correct answer: {q.correct_answer}.</strong>{' '}
                          {q.explanation}
                        </p>
                      </details>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {companyData?.description && (
              <section className="mt-10 pt-6 border-t border-gray-200">
                <div className="bg-white rounded-xl p-6 border border-gray-100">
                  <h2 className="text-lg font-bold text-gray-900 mb-3">About the {short} Assessment</h2>
                  <div
                    className="prose prose-sm max-w-none text-gray-600"
                    dangerouslySetInnerHTML={{ __html: companyData.description }}
                  />
                </div>
              </section>
            )}
          </div>
        </div>

        <aside className="hidden lg:flex flex-col gap-6 w-[300px] shrink-0 sticky top-20 pt-6">
          <AdUnit slot="3186016550" format="auto" style={{ display: 'block', width: '300px', minHeight: '250px' }} />
          <AdUnit slot="5285566285" format="auto" style={{ display: 'block', width: '300px', minHeight: '250px' }} />
        </aside>
      </div>
    </>
  );
}
