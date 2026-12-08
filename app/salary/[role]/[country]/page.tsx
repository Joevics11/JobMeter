import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar } from 'lucide-react';
import { ArticleSchema, BreadcrumbListSchema, FAQSchema } from '@/components/seo/StructuredData';
import BlogMarkdownRenderer from '@/components/BlogMarkdownRenderer';
import { SITE_URL } from '@/lib/site';
import { COUNTRY_BY_SLUG, ROLE_BY_SLUG, salaryPath } from '@/lib/salarySlugs';
import { getAllLiveSalaryPages, getSalaryPage, salaryUrl } from '@/lib/salaryPages';
import { GCC_SALARY_DATA } from '@/lib/salaryData';

// New rows go live within an hour with no redeploy. A URL with no qualifying
// row is a real 404 (notFound), never an indexable empty shell.
export const revalidate = 3600;
export const dynamicParams = true;

type Params = { role: string; country: string };

export async function generateStaticParams() {
  const pages = await getAllLiveSalaryPages();
  return pages.map((p) => ({ role: p.role_slug, country: p.country_slug }));
}

export async function generateMetadata(props: { params: Promise<Params> }): Promise<Metadata> {
  const params = await props.params;
  const page = await getSalaryPage(params.role, params.country);
  if (!page) return { title: 'Not Found | JobMeter', robots: { index: false, follow: false } };

  const url = salaryUrl(page.role_slug, page.country_slug);
  return {
    title: page.meta_title!,
    description: page.meta_description!,
    authors: [{ name: page.author_name || 'JobMeter Team' }],
    alternates: { canonical: url },
    openGraph: {
      title: page.meta_title!,
      description: page.meta_description!,
      url,
      siteName: 'JobMeter',
      type: 'article',
      publishedTime: page.published_at!,
      modifiedTime: page.updated_at || page.published_at!,
    },
    twitter: { card: 'summary_large_image', title: page.meta_title!, description: page.meta_description! },
  };
}

const fmt = (n: number) => n.toLocaleString('en-US');

export default async function SalaryPage(props: { params: Promise<Params> }) {
  const params = await props.params;
  const role = ROLE_BY_SLUG[params.role];
  const country = COUNTRY_BY_SLUG[params.country];
  if (!role || !country) notFound();

  const page = await getSalaryPage(params.role, params.country);
  if (!page) notFound();

  // Researched figures block: shown only when the data file has this role.
  const countryData = country.dataKey ? GCC_SALARY_DATA[country.dataKey] : null;
  const figures = countryData?.roles?.[role.name] as
    | Record<'junior' | 'mid' | 'senior', { low: number; median: number; high: number }>
    | undefined;

  // Internal links point only at pages that are actually live.
  const live = await getAllLiveSalaryPages();
  const sameRole = live.filter((p) => p.role_slug === page.role_slug && p.country_slug !== page.country_slug);
  const sameCountry = live.filter((p) => p.country_slug === page.country_slug && p.role_slug !== page.role_slug);

  const url = salaryUrl(page.role_slug, page.country_slug);
  const faqs = (page.faqs ?? []).filter((f) => f.question && f.answer);
  const sources = (page.sources ?? []).filter((s) => s.title && s.url);
  const date = (d: string) => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <>
      <ArticleSchema
        headline={page.h1_title!}
        description={page.meta_description!}
        datePublished={page.published_at!}
        dateModified={page.updated_at || page.published_at!}
        author={{ name: page.author_name || 'JobMeter Team' }}
        url={url}
      />
      <BreadcrumbListSchema
        items={[
          { name: 'Home', url: SITE_URL },
          { name: 'Salaries', url: `${SITE_URL}/salary` },
          { name: `${role.name} in ${country.name}`, url },
        ]}
      />
      {faqs.length > 0 && <FAQSchema faqs={faqs} />}

      <div className="min-h-screen bg-gray-50">
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <nav className="flex items-center gap-2 text-sm text-gray-600">
              <Link prefetch={false} href="/" className="hover:text-blue-600">Home</Link>
              <span>/</span>
              <Link prefetch={false} href="/salary" className="hover:text-blue-600">Salaries</Link>
              <span>/</span>
              <span className="text-gray-900 font-medium line-clamp-1">{role.name} in {country.name}</span>
            </nav>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Link prefetch={false} href="/salary" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-6 font-medium">
            <ArrowLeft size={20} />
            All salary guides
          </Link>

          <article className="bg-white rounded-lg p-6 lg:p-8">
            <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">{page.h1_title}</h1>
            <div className="flex flex-wrap items-center gap-4 mb-6 pb-6 border-b border-gray-200 text-sm text-gray-600">
              <span className="font-medium text-gray-900">{page.author_name || 'JobMeter Team'}</span>
              <span className="flex items-center gap-1">
                <Calendar size={16} />
                Updated {date(page.updated_at || page.published_at!)}
              </span>
            </div>

            <BlogMarkdownRenderer content={page.content!} />

            {figures && countryData && (
              <section className="mt-10 pt-8 border-t border-gray-200" aria-labelledby="figures-heading">
                <h2 id="figures-heading" className="text-2xl font-bold text-gray-900 mb-2">
                  {role.name} monthly salary range in {country.name}
                </h2>
                <p className="text-sm text-gray-600 mb-4">
                  Monthly figures in {countryData.currency}. Low and high are the 25th and 75th percentiles.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border border-gray-200">
                    <thead className="bg-gray-50 text-gray-700">
                      <tr>
                        <th className="px-4 py-2">Level</th>
                        <th className="px-4 py-2">Low</th>
                        <th className="px-4 py-2">Median</th>
                        <th className="px-4 py-2">High</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['junior', 'mid', 'senior'] as const).map((lvl) => (
                        <tr key={lvl} className="border-t border-gray-200">
                          <td className="px-4 py-2 font-medium capitalize">{lvl}</td>
                          <td className="px-4 py-2">{fmt(figures[lvl].low)}</td>
                          <td className="px-4 py-2 font-semibold">{fmt(figures[lvl].median)}</td>
                          <td className="px-4 py-2">{fmt(figures[lvl].high)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {faqs.length > 0 && (
              <section className="mt-10 pt-8 border-t border-gray-200">
                <h2 className="text-2xl font-bold text-gray-900 mb-5">Frequently asked questions</h2>
                <div className="space-y-5">
                  {faqs.map((f) => (
                    <div key={f.question}>
                      <h3 className="font-semibold text-gray-900 mb-1">{f.question}</h3>
                      <p className="text-gray-700 leading-relaxed">{f.answer}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {sources.length > 0 && (
              <section className="mt-10 pt-8 border-t border-gray-200">
                <h2 className="text-lg font-bold text-gray-900 mb-3">Sources</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700">
                  {sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} rel="noopener noreferrer" target="_blank" className="text-blue-600 hover:underline">{s.title}</a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>

          {sameRole.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-bold text-gray-900 mb-3">{role.name} salaries in other countries</h2>
              <div className="flex flex-wrap gap-3 text-sm">
                {sameRole.map((p) => (
                  <Link key={p.country_slug} prefetch={false} href={salaryPath(p.role_slug, p.country_slug)}
                    className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-600">
                    {COUNTRY_BY_SLUG[p.country_slug].name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {sameCountry.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-bold text-gray-900 mb-3">More salary guides for {country.name}</h2>
              <div className="flex flex-wrap gap-3 text-sm">
                {sameCountry.slice(0, 12).map((p) => (
                  <Link key={p.role_slug} prefetch={false} href={salaryPath(p.role_slug, p.country_slug)}
                    className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-600">
                    {ROLE_BY_SLUG[p.role_slug].name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="mt-10 pt-8 border-t border-gray-200 flex flex-wrap gap-3 text-sm">
            <Link prefetch={false} href="/tools/salary-benchmark" className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-600">Salary benchmark tool</Link>
            <Link prefetch={false} href="/tools/take-home-pay-calculator" className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-600">Take-home pay calculator</Link>
            <Link prefetch={false} href="/jobs" className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:text-blue-600">Browse open jobs</Link>
          </div>
        </div>
      </div>
    </>
  );
}
