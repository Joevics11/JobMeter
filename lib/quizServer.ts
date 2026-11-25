// 📁 lib/quizServer.ts
// Server-only helpers for the quiz SEO pages. Counts + sample questions are
// fetched at build/revalidate time so the HTML Google receives has real content.
import { quizSupabase } from '@/lib/quizSupabase';
import { COMPANIES } from '@/lib/quizCompanies';

export interface SampleQuestion {
  id: string;
  section: string | null;
  question_text: string;
  option_a: string | null;
  option_b: string | null;
  option_c: string | null;
  option_d: string | null;
  option_e: string | null;
  correct_answer: string;
  explanation: string | null;
}

export async function getObjectiveCount(company: string): Promise<number> {
  try {
    const { count } = await quizSupabase
      .from('objective_questions')
      .select('id', { count: 'exact', head: true })
      .ilike('company', company)
      .eq('is_active', true);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function getTheoryCount(company: string): Promise<number> {
  try {
    const { count } = await quizSupabase
      .from('theory_questions')
      .select('id', { count: 'exact', head: true })
      .ilike('company', company)
      .eq('is_active', true);
    return count ?? 0;
  } catch {
    return 0;
  }
}

// Distinct section names for a company's active objective questions, sorted for
// a stable server render (no client-side fetch / layout flash on the picker).
export async function getSections(company: string): Promise<string[]> {
  try {
    const { data } = await quizSupabase
      .from('objective_questions')
      .select('section')
      .ilike('company', company)
      .eq('is_active', true)
      .range(0, 4999);
    const set = new Set<string>();
    (data ?? []).forEach((r: { section: string | null }) => { if (r.section) set.add(r.section); });
    return [...set].sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export async function getSampleQuestions(company: string, limit = 4): Promise<SampleQuestion[]> {
  try {
    const { data } = await quizSupabase
      .from('objective_questions')
      .select('id, section, question_text, option_a, option_b, option_c, option_d, option_e, correct_answer, explanation')
      .ilike('company', company)
      .eq('is_active', true)
      .order('id', { ascending: true })
      .limit(limit);
    return (data as SampleQuestion[]) ?? [];
  } catch {
    return [];
  }
}

// Companies that actually have practice content — used for the sitemap and
// for hub-page "Coming soon" labelling.
export async function getCompaniesWithQuestions(): Promise<string[]> {
  const counts = await Promise.all(
    COMPANIES.map(async (c) => ({ c, n: await getObjectiveCount(c) }))
  );
  return counts.filter((x) => x.n > 0).map((x) => x.c);
}
