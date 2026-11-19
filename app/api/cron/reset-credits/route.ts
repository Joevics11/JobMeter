// app/api/cron/reset-credits/route.ts
// Called by cron-job.org (or any scheduler):
//   https://jobmeter.app/api/cron/reset-credits?secret=<CRON_SECRET>
//
// Resets every user's monthly credits, so it must not be callable by the public.
// CRON_SECRET is set in the environment. The secret can be sent either as the
// ?secret= query parameter (easiest for cron-job.org) or as an
// "Authorization: Bearer <secret>" header. If CRON_SECRET isn't configured the
// route is refused, so it can never be left open by accident.

import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'crypto';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: 'CRON_SECRET is not configured' }, { status: 503 });
  }

  const url = new URL(req.url);
  const provided =
    url.searchParams.get('secret') ||
    (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!provided || !safeEqual(provided, secret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { error } = await supabase.rpc('reset_monthly_credits');

  if (error) {
    console.error(error);
    return Response.json({ success: false }, { status: 500 });
  }

  return Response.json({ success: true });
}
