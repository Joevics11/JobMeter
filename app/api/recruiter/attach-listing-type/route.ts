import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const LISTING_TYPES = ['job', 'volunteer', 'trainee'] as const;
const RECENT_WINDOW_MS = 10 * 60 * 1000;

// Follow-up patch for /submit (same pattern as attach-screening-config): the
// submit-job edge function doesn't know about listing_type, so after it creates
// the submission row we tag the caller's most recent submission.
//
// Unlike attach-screening-config this derives the user from the bearer token
// rather than trusting a userId in the body.
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = userData.user.id;

    const { listingType, stipendType, durationText, offersCertificate } = await req.json();

    if (!LISTING_TYPES.includes(listingType) || listingType === 'job') {
      return NextResponse.json({ error: 'Invalid listing type' }, { status: 400 });
    }

    const { data: submission, error: findError } = await supabase
      .from('user_submitted_jobs')
      .select('id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (findError || !submission) {
      return NextResponse.json({ error: 'Could not find the submission to update' }, { status: 404 });
    }

    // Guard against tagging an old submission if the new one somehow failed to save.
    if (Date.now() - new Date(submission.created_at).getTime() > RECENT_WINDOW_MS) {
      return NextResponse.json({ error: 'No recent submission to update' }, { status: 409 });
    }

    const { error: updateError } = await supabase
      .from('user_submitted_jobs')
      .update({
        listing_type: listingType,
        stipend_type: stipendType === 'allowance' ? 'allowance' : 'none',
        duration_text: typeof durationText === 'string' && durationText.trim() ? durationText.trim().slice(0, 100) : null,
        offers_certificate: !!offersCertificate,
        // Non-paid listings are always in-app, and never carry a salary.
        apply_in_app: true,
        salary_range: null,
        salary_abbreviation: null,
      })
      .eq('id', submission.id);

    if (updateError) {
      console.error('attach-listing-type update error:', updateError);
      return NextResponse.json({ error: 'Failed to attach listing type' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('attach-listing-type error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
