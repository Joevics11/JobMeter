import { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/site';
import { COUNTRY_BY_SLUG, ROLE_BY_SLUG, salaryPath } from '@/lib/salarySlugs';
import { getAllLiveSalaryPages } from '@/lib/salaryPages';

export const revalidate = 3600;

// The hub lists only live guides. With none published it is noindex so an
// empty hub never competes with real pages.
export async function generateMetadata(): Promise<Metadata> {
  const live = await getAllLiveSalaryPages();
  const url = `${SITE_URL}/salary`;
  return {
    title: 'Salary Guides by Role and Country | JobMeter',
    description: 'Researched salary guides for in-demand roles across the Gulf and beyond: what jobs pay, what affects pay and what to negotiate.',
    alternates: { canonical: url },
    robots: live.length === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function SalaryHub() {
  const live = await getAllLiveSalaryPages();
  const byCountry = new Map<string, typeof live>();
  for (const p of live) byCountry.set(p.country_slug, [...(byCountry.get(p.country_slug) ?? []), p]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Salary guides by role and country</h1>
        <p className="text-gray-700 mb-8">
          Each guide is researched and written for one role in one country. Looking for a quick estimate instead?
          Try the <Link prefetch={false} href="/tools/salary-benchmark" className="text-blue-600 hover:underline">salary benchmark tool</Link>.
        </p>

        {live.length === 0 && <p className="text-gray-600">Guides are being added. Check back soon.</p>}

        {Array.from(byCountry.entries()).map(([slug, pages]) => (
          <section key={slug} className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-3">
              {COUNTRY_BY_SLUG[slug].flag} {COUNTRY_BY_SLUG[slug].name}
            </h2>
            <ul className="grid sm:grid-cols-2 gap-2">
              {pages.map((p) => (
                <li key={p.role_slug}>
                  <Link prefetch={false} href={salaryPath(p.role_slug, p.country_slug)}
                    className="block px-4 py-3 bg-white rounded-lg border border-gray-200 text-gray-800 hover:border-blue-300 hover:text-blue-600">
                    {ROLE_BY_SLUG[p.role_slug].name} salary in {COUNTRY_BY_SLUG[slug].name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
