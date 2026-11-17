import { NextRequest, NextResponse } from 'next/server';
import { getJobQuota } from '@/lib/services/jobQuotaService';
import { safeSubmitLimit, getClientIp } from '@/lib/rate-limit';
import { getAuthedUserId } from '@/lib/auth/serverAuth';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// This sits in front of the submit-job edge function so we can enforce the
// active-job limit BEFORE any AI processing happens (checking after would
// waste the user's time), and so we can reliably consume a single-post
// credit only once the job submission actually succeeds.
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = await safeSubmitLimit(`${ip}:submit`);
    if (!limit.success) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many job submissions — please slow down and try again shortly.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    // The poster is the verified logged-in user. A userId in the body is ignored,
    // otherwise anyone could post under a fresh or someone else's id and dodge the
    // job limit, or spend a paying customer's plan.
    const userId = await getAuthedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Please sign in to post a job.' }, { status: 401 });
    }
    const userLimit = await safeSubmitLimit(`user:${userId}:submit`);
    if (!userLimit.success) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many job submissions — please slow down and try again shortly.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }
    const body = { ...(await req.json()), userId };

    const quota = await getJobQuota(userId);

    if (!quota.canPublish) {
      return NextResponse.json(
        {
          error: 'JOB_LIMIT_REACHED',
          message: "You've reached your active job limit.",
          used: quota.used,
          planCap: quota.unlimited ? null : quota.planCap,
          unlimited: quota.unlimited,
          availableCredits: quota.availableCredits,
        },
        { status: 403 }
      );
    }

    const edgeResponse = await fetch(`${supabaseUrl}/functions/v1/submit-job`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseAnonKey}`,
        // Lets the edge function tell "came through our proxy" from "called directly
        // with the public anon key". See docs/submit-job-edge-function.md.
        ...(process.env.SUBMIT_JOB_PROXY_SECRET
          ? { 'x-proxy-secret': process.env.SUBMIT_JOB_PROXY_SECRET }
          : {}),
      },
      body: JSON.stringify(body),
    });

    const result = await edgeResponse.json();

    if (!edgeResponse.ok) {
      return NextResponse.json(result, { status: edgeResponse.status });
    }

    // A single-post credit is now consumed inside the database (the
    // enforce_job_limit_on_submission trigger), atomically with the insert, so
    // concurrent requests can't spend one credit twice.

    return NextResponse.json(result, { status: edgeResponse.status });
  } catch (err: any) {
    console.error('Job submit proxy error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
