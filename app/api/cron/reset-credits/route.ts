// app/api/cron/reset-credits/route.ts
// https://yourdomain.com/api/cron/reset-credits
//
// Resets every user's monthly credits, so it must not be callable by the public.
// Set CRON_SECRET in the environment and have the scheduler send
// `Authorization: Bearer <CRON_SECRET>`. Until CRON_SECRET is set the route stays
// open (so an existing scheduler keeps working) — set it as soon as you can.

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { error } = await supabase.rpc('reset_monthly_credits');

  if (error) {
    console.error(error);
    return Response.json({ success: false }, { status: 500 });
  }

  return Response.json({ success: true });
}
