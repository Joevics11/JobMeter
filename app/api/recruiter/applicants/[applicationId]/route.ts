import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { mapOnboardingToCVData } from '@/lib/cv-template-pages/onboarding-fetch';
import { getAuthedUserId } from '@/lib/auth/serverAuth';
import { isApplicationStatus } from '@/lib/constants/applicationStatus';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Hide/restore an applicant, or set their status (viewed / shortlisted / not selected).
// Never deletes the underlying application row, so this is always reversible.
export async function PATCH(req: NextRequest, props: { params: Promise<{ applicationId: string }> }) {
  const params = await props.params;
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const applicationId = params.applicationId;
    const body = await req.json();
    const userId = await getAuthedUserId(req);
    const { hidden, status } = body as { hidden?: boolean; status?: string };

    if (!userId) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }
    if (typeof hidden !== 'boolean' && !isApplicationStatus(status)) {
      return NextResponse.json({ error: 'Missing hidden or status' }, { status: 400 });
    }

    const { data: application, error: appError } = await supabase
      .from('applications')
      .select('id, job_id')
      .eq('id', applicationId)
      .maybeSingle();

    if (appError || !application) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    const { data: job } = await supabase
      .from('jobs')
      .select('id, posted_by_user_id')
      .eq('id', application.job_id)
      .maybeSingle();

    if (!job || job.posted_by_user_id !== userId) {
      return NextResponse.json({ error: 'Not authorized to modify this applicant' }, { status: 403 });
    }

    const update: Record<string, any> = {};
    if (typeof hidden === 'boolean') update.hidden_at = hidden ? new Date().toISOString() : null;
    if (isApplicationStatus(status)) {
      update.status = status;
      update.status_updated_at = new Date().toISOString();
    }

    const { error: updateError } = await supabase
      .from('applications')
      .update(update)
      .eq('id', applicationId);

    if (updateError) {
      return NextResponse.json({ error: 'Failed to update applicant' }, { status: 500 });
    }

    return NextResponse.json({ success: true, hidden, status });
  } catch (err) {
    console.error('PATCH /api/recruiter/applicants/[applicationId] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest, props: { params: Promise<{ applicationId: string }> }) {
  const params = await props.params;
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const userId = await getAuthedUserId(req);
    const applicationId = params.applicationId;

    if (!userId) {
      return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    }

    const { data: application, error: appError } = await supabase
      .from('applications')
      .select('id, job_id, applicant_id, cover_letter, answers, application_method, created_at, screening_attempt_id, applicant_name, applicant_email, applicant_phone, status')
      .eq('id', applicationId)
      .maybeSingle();

    if (appError || !application) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    const { data: job } = await supabase
      .from('jobs')
      .select('id, title, posted_by_user_id, screening_enabled')
      .eq('id', application.job_id)
      .maybeSingle();

    if (!job || job.posted_by_user_id !== userId) {
      return NextResponse.json({ error: 'Not authorized to view this applicant' }, { status: 403 });
    }

    // Opening an application marks it as viewed, so the applicant can see it has been looked at.
    let currentStatus: string = application.status;
    if (currentStatus === 'applied') {
      currentStatus = 'viewed';
      await supabase
        .from('applications')
        .update({ status: 'viewed', status_updated_at: new Date().toISOString() })
        .eq('id', applicationId);
    }

    // Same source of truth as the Settings "Edit Profile" page (onboarding_data,
    // select('*')) mapped through the same mapOnboardingToCVData(), so recruiters
    // see the exact same CV fields the candidate themselves can edit — not a
    // hand-picked subset.
    const [{ data: profile }, { data: onboarding }, { data: attempt }] = await Promise.all([
      supabase.from('profiles').select('id, full_name, email, phone').eq('id', application.applicant_id).maybeSingle(),
      supabase.from('onboarding_data').select('*').eq('user_id', application.applicant_id).maybeSingle(),
      application.screening_attempt_id
        ? supabase
            .from('screening_attempts')
            .select('id, mcq_score, written_score, passed, time_taken_seconds')
            .eq('id', application.screening_attempt_id)
            .maybeSingle()
        : Promise.resolve({ data: null as any }),
    ]);

    const cv = onboarding ? mapOnboardingToCVData(onboarding) : null;

    return NextResponse.json({
      jobTitle: job.title,
      applicant: {
        id: application.applicant_id,
        // The name/email/phone the candidate actually submitted with this
        // application take priority over their (possibly since-changed) profile/CV.
        name: application.applicant_name || profile?.full_name || cv?.personalDetails.name || 'Applicant',
        email: application.applicant_email || profile?.email || cv?.personalDetails.email || '',
        phone: application.applicant_phone || profile?.phone || cv?.personalDetails.phone || '',
        experienceLevel: onboarding?.experience_level || '',
        sector: onboarding?.sector || '',
        cv,
      },
      application: {
        id: application.id,
        applicationMethod: application.application_method,
        createdAt: application.created_at,
        status: currentStatus,
        coverLetter: application.cover_letter,
        answers: Array.isArray(application.answers) ? application.answers : [],
      },
      screening: attempt || null,
    });
  } catch (err) {
    console.error('GET /api/recruiter/applicants/[applicationId] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

