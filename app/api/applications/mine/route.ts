import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuthedUserId } from '@/lib/auth/serverAuth';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function GET(req: NextRequest) {
  // Only the signed-in user's own applications (verified token, not a userId in the URL).
  const userId = await getAuthedUserId(req);
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const { data: applications, error } = await supabase
    .from('applications')
    .select('id, job_id, application_method, cover_letter, answers, applicant_name, applicant_email, applicant_phone, status, created_at')
    .eq('applicant_id', userId)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!applications || applications.length === 0) return NextResponse.json({ applications: [] });

  const jobIds = applications.map((a) => a.job_id);
  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, title, company, slug, country, status')
    .in('id', jobIds);

  const jobsById = new Map((jobs || []).map((j) => [j.id, j]));

  const result = applications.map((a) => {
    const job = jobsById.get(a.job_id);
    // `company` is stored as jsonb ({ name, website, industry }), not a plain
    // string — passing the raw object to the client crashed the page (React
    // can't render an object as a child). Extract just the name here.
    const companyName =
      job && typeof job.company === 'object' && job.company !== null
        ? (job.company as any).name || null
        : (job?.company as string | null) || null;
    const inApp = a.application_method === 'in_app';
    return {
      id: a.id,
      appliedAt: a.created_at,
      method: a.application_method,
      hasCoverLetter: !!a.cover_letter,
      // Status and "what you sent" only exist for in-app applications.
      status: inApp ? a.status : null,
      sent: inApp
        ? {
            name: a.applicant_name,
            email: a.applicant_email,
            phone: a.applicant_phone,
            coverLetter: a.cover_letter,
            answers: Array.isArray(a.answers) ? a.answers : [],
          }
        : null,
      job: job
        ? { id: job.id, title: job.title, company: companyName, slug: job.slug, country: job.country, status: job.status }
        : null,
    };
  });

  return NextResponse.json({ applications: result });
}
