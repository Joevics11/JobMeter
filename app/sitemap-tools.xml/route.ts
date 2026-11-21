// app/sitemap-tools.xml/route.ts
// Built from lib/toolsNav.ts — the same list the footer, tools hub and
// cross-link strips use — so adding a tool in one place puts it in the sitemap
// too. (This file used to hardcode its own 49-tool list, which drifted: it was
// missing the AI Document Generator.) A unit test fails if a tool folder is
// not registered.

import { TOOLS_NAV } from '@/lib/toolsNav';
import { companyToSlug } from '@/lib/quizCompanies';
import { SITE_URL, buildUrlset, xmlResponse, type SitemapEntry } from '@/lib/sitemap';

export const revalidate = 3600;

export async function GET() {
  const entries: SitemapEntry[] = TOOLS_NAV.filter((tool) => tool.route.startsWith('/tools/')).map((tool) => ({
    loc: `${SITE_URL}${tool.route}`,
  }));

  // Quiz company landing pages — only companies that actually have questions
  // (empty ones are noindex until content is added).
  try {
    // Lazy import: lib/quizSupabase builds its client at module load and throws
    // if the quiz project's env vars are missing — that must not take the
    // whole tools sitemap down.
    const { getCompaniesWithQuestions } = await import('@/lib/quizServer');
    const quizCompanies = await getCompaniesWithQuestions();
    for (const company of quizCompanies) {
      entries.push({ loc: `${SITE_URL}/tools/quiz/${companyToSlug(company)}` });
    }
  } catch (err) {
    console.error('[sitemap] quiz companies failed, listing tools only:', err);
  }

  return xmlResponse(buildUrlset(entries));
}
