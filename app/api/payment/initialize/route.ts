import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { initializePayment } from '@/lib/services/paymentService';
import {
  JOB_POSTING_PLANS, FEATURED_JOB_PLANS, DEFAULT_FEATURED_PLAN, LEGACY_SUBSCRIPTION_PRICES,
  JobPostingPlanId, FeaturedPlanId,
} from '@/lib/constants/jobPricing';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, amount, userId, paymentType, planId, planType, creditAmount, callback_url, metadata } = body;

    if (!email || !amount || !userId || !paymentType) {
      return NextResponse.json(
        { error: 'Missing required fields: email, amount, userId, paymentType' },
        { status: 400 }
      );
    }

    // SECURITY: verify the caller actually is the userId they claim to be,
    // using their own Supabase access token — not just whatever the request
    // body says. Without this, anyone could POST here with someone else's
    // userId and have a payment credited to that person's account instead
    // of their own.
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Missing authorization token' }, { status: 401 });
    }
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user: verifiedUser }, error: authError } = await supabaseAuth.auth.getUser(token);
    if (authError || !verifiedUser || verifiedUser.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // SECURITY: only these payment types exist. 'credits' (client-priced) is no
    // longer sold anywhere in the app, so it is refused rather than trusted.
    if (paymentType !== 'job_listing' && paymentType !== 'featured_job' && paymentType !== 'subscription') {
      return NextResponse.json({ error: 'Unsupported payment type' }, { status: 400 });
    }

    // SECURITY: never trust a client-supplied amount, plan, or metadata. The
    // price and what the payment unlocks are recomputed here from the shared
    // pricing constants, and the metadata Paystack stores (which the webhook
    // later acts on) is built on the server only.
    let verifiedAmount: number;
    let serverPlanType: string | undefined = planType;
    let serverMetadata: Record<string, any> = {};

    if (paymentType === 'job_listing') {
      const plan = JOB_POSTING_PLANS[planType as JobPostingPlanId];
      if (!plan) {
        return NextResponse.json({ error: 'Unknown job listing plan' }, { status: 400 });
      }
      verifiedAmount = plan.amount;
    } else if (paymentType === 'featured_job') {
      // Featured is an ADD-ON: it can only be bought for a job that is already
      // published and belongs to the buyer.
      const featuredPlanId = (planType || metadata?.featured_plan || DEFAULT_FEATURED_PLAN) as FeaturedPlanId;
      const featuredPlan = FEATURED_JOB_PLANS[featuredPlanId];
      if (!featuredPlan) {
        return NextResponse.json({ error: 'Unknown featured plan' }, { status: 400 });
      }
      if (!metadata?.job_id || typeof metadata.job_id !== 'string') {
        return NextResponse.json({ error: 'Featured job payments require metadata.job_id' }, { status: 400 });
      }
      const supabaseCheck = createClient(supabaseUrl, supabaseAnonKey);
      const { data: job } = await supabaseCheck
        .from('jobs')
        .select('posted_by_user_id, status')
        .eq('id', metadata.job_id)
        .maybeSingle();
      if (!job || job.posted_by_user_id !== userId) {
        return NextResponse.json({ error: 'You can only feature your own job listings' }, { status: 403 });
      }
      if (job.status !== 'active') {
        return NextResponse.json(
          { error: 'Only a published (active) job can be featured. Publish the job first, then add Featured.' },
          { status: 400 }
        );
      }
      verifiedAmount = featuredPlan.amount;
      serverPlanType = featuredPlanId;
      serverMetadata = { job_id: metadata.job_id, featured_plan: featuredPlanId, featured_days: featuredPlan.durationDays };
    } else {
      // Legacy job-seeker packages (Pro / Apply for Me) — priced server-side too.
      const legacyPrice = LEGACY_SUBSCRIPTION_PRICES[planType as string];
      if (!legacyPrice) {
        return NextResponse.json({ error: 'Unknown subscription plan' }, { status: 400 });
      }
      verifiedAmount = legacyPrice;
    }

    const result = await initializePayment({
      email,
      amount: verifiedAmount,
      userId,
      paymentType,
      planId,
      planType: serverPlanType,
      callback_url,
      metadata: serverMetadata,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      reference: result.reference,
      authorizationUrl: result.authorizationUrl,
    });
  } catch (error: any) {
    console.error('Payment initialization error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to initialize payment' },
      { status: 500 }
    );
  }
}