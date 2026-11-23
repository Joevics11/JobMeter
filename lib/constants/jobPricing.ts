// Pricing for job-posting quota and featured placement.
// All amounts are in Naira (NGN), charged via Paystack.
//
// Model:
// - Free: 1 concurrent active job listing, no expiry.
// - starter_monthly / basic_monthly / bulk_monthly: one-time payments
//   that unlock a 30-day window (tracked in user_subscriptions, same pattern
//   as talent_unlimited) during which the concurrent-active-job cap is
//   raised. "Monthly" describes the window length, not real recurring
//   billing — paying again extends it another 30 days.
//   Slots stack ON TOP of the free FREE_ACTIVE_JOB_LIMIT the same way a
//   legacy single-post credit stacks on top rather than replacing it.
//   Once the window expires, the cap reverts to FREE_ACTIVE_JOB_LIMIT — any
//   jobs already live over that stay live, but no new ones can be
//   published until the count drops back under it.
// - Any active starter/basic/bulk plan also unlocks free Talent Pool
//   access (see /api/talent's isUnlimited check) — that's the starter
//   plan's main selling point, since it doesn't add extra job slots.
export const JOB_POSTING_PLANS = {
  starter_monthly: {
    amount: 5000,
    kind: 'subscription' as const,
    extraActiveJobSlots: 0, // same job cap as free — the real benefit is free Talent Pool access
    label: '1 active job',
    sublabel: '₦5,000/month',
  },
  basic_monthly: {
    amount: 10000,
    kind: 'subscription' as const,
    extraActiveJobSlots: 2, // on top of FREE_ACTIVE_JOB_LIMIT, not a total
    label: 'Up to 3 active jobs',
    sublabel: '₦10,000/month',
  },
  // 20 active jobs in total (FREE_ACTIVE_JOB_LIMIT + 19). There is no unlimited plan.
  // NOTE: this plan is stored in user_subscriptions as plan_type 'job_posting_unlimited'
  // (the database only accepts a fixed list of plan types and that value already existed;
  // it now means "20 active jobs", not unlimited).
  bulk_monthly: {
    amount: 50000,
    kind: 'subscription' as const,
    extraActiveJobSlots: 19,
    label: 'Up to 20 active jobs',
    sublabel: '₦50,000/month',
  },
} as const;

export type JobPostingPlanId = keyof typeof JOB_POSTING_PLANS;

// Featured placement is an ADD-ON: it can only be bought for a job that is
// already published (status 'active') and owned by the buyer. The amount and
// duration are always taken from this table on the server — never from the
// client — so the price and the number of featured days can't be tampered with.
export const FEATURED_JOB_PLANS = {
  featured_7d: { amount: 10000, durationDays: 7, label: '7 days' },
  featured_30d: { amount: 20000, durationDays: 30, label: '30 days' },
} as const;

export type FeaturedPlanId = keyof typeof FEATURED_JOB_PLANS;
export const DEFAULT_FEATURED_PLAN: FeaturedPlanId = 'featured_7d';

// Kept for older imports: the entry-level (7-day) featured price.
export const FEATURED_JOB_PRICE = FEATURED_JOB_PLANS.featured_7d;

// Server-side price list for the legacy job-seeker packages (Apply for Me /
// Pro) that still go through paymentType 'subscription'. The client-supplied
// amount is never trusted for these.
export const LEGACY_SUBSCRIPTION_PRICES: Record<string, number> = {
  pro: 2499,
  apply_for_me: 5000,
};

export const FREE_ACTIVE_JOB_LIMIT = 1;
export const SUBSCRIPTION_DURATION_DAYS = 30;
