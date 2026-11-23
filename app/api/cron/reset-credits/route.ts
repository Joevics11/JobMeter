// app/api/cron/reset-credits/route.ts
// Called by cron-job.org:
//   https://jobmeter.app/api/cron/reset-credits
//
// Optional protection: if a CRON_SECRET environment variable is set, the request must
// include it, either as  ?secret=<CRON_SECRET>  (easiest on cron-job.org) or as an
// "Authorization: Bearer <CRON_SECRET>" header. If CRON_SECRET is NOT set the route works
// exactly as before, so an existing scheduler never stops working.

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const provided =
      new URL(req.url).searchParams.get('secret') ||
      (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (provided !== secret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const { error } = await supabase.rpc('reset_monthly_credits');

  if (error) {
    console.error(error);
    return Response.json({ success: false }, { status: 500 });
  }

  return Response.json({ success: true });
}
