// Edge Function: process-auto-applications
//
// The worker for auto mode. Runs every few minutes (pg_cron -> pg_net) and works through the queue that
// `enqueue_auto_applications()` fills: for each queued row it calls `prepare-application` (tailored CV + email)
// and then `send-application` (Resend). Small batches, sequential, with a time budget, so one run never overlaps badly.
//
// Auth: header `x-cron-secret` must equal the AUTO_APPLY_CRON_SECRET function secret (or the service role key).
// Without the secret configured the function refuses to run.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const BATCH = 5;
const TIME_BUDGET_MS = 110_000;
const MAX_ATTEMPTS = 3;

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Errors from prepare that can never succeed on retry.
const TERMINAL_PREPARE_ERRORS = new Set(['job_closed', 'job_not_found', 'no_apply_email', 'profile_incomplete']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('AUTO_APPLY_CRON_SECRET') ?? '';
  if (!supabaseUrl || !serviceKey) return json({ error: 'not_configured' }, 500);
  if (!cronSecret) return json({ error: 'cron_secret_not_set' }, 503);

  const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (req.headers.get('x-cron-secret') !== cronSecret && bearer !== serviceKey) return json({ error: 'unauthorized' }, 401);

  const started = Date.now();
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const stats = { picked: 0, sent: 0, skipped: 0, failed: 0, retried: 0, cancelled: 0 };

  try {
    // Make sure new matches are queued first (cheap, idempotent).
    await supabase.rpc('enqueue_auto_applications', { p_dry_run: false });

    const { data: rows, error } = await supabase
      .from('job_applications')
      .select('id, user_id, job_id, prepared_at, retry_count')
      .eq('application_method', 'auto')
      .in('application_status', ['pending', 'retrying'])
      .lt('retry_count', MAX_ATTEMPTS)
      .order('created_at', { ascending: true })
      .limit(40);
    if (error) throw new Error(error.message);

    const userIds = [...new Set((rows ?? []).map((r) => r.user_id))];
    const { data: settingsRows } = userIds.length
      ? await supabase.from('auto_apply_settings').select('user_id, enabled, paused_until').in('user_id', userIds)
      : { data: [] as any[] };
    const settings = new Map((settingsRows ?? []).map((s: any) => [s.user_id, s]));
    const cappedUsers = new Set<string>();

    const call = async (fn: string, payload: unknown) => {
      const res = await fetch(`${supabaseUrl}/functions/v1/${fn}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(90_000),
      });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    };

    const fail = async (id: string, message: string, terminal: boolean) => {
      await supabase.from('job_applications').update({
        application_status: 'failed',
        error_message: message.slice(0, 250),
        ...(terminal ? { retry_count: MAX_ATTEMPTS } : {}),
      }).eq('id', id);
      stats.failed++;
    };

    for (const row of rows ?? []) {
      if (stats.picked >= BATCH || Date.now() - started > TIME_BUDGET_MS) break;
      if (cappedUsers.has(row.user_id)) { stats.skipped++; continue; }

      const s: any = settings.get(row.user_id);
      const off = !s || !s.enabled || (s.paused_until && new Date(s.paused_until) > new Date());
      if (off) {
        await supabase.from('job_applications').update({
          application_status: 'failed', error_message: 'Cancelled: auto apply was switched off or paused', retry_count: MAX_ATTEMPTS,
        }).eq('id', row.id);
        stats.cancelled++;
        continue;
      }
      stats.picked++;

      // 1) prepare (tailored CV + email) unless already done
      if (!row.prepared_at) {
        const prep = await call('prepare-application', { jobId: row.job_id, userId: row.user_id, method: 'auto' });
        const err = prep.body?.error as string | undefined;
        if (prep.status !== 200) {
          if (prep.status === 409 && err === 'already_applied') { stats.skipped++; continue; }
          if (prep.status === 429) { cappedUsers.add(row.user_id); stats.skipped++; continue; }
          if (err && TERMINAL_PREPARE_ERRORS.has(err)) {
            await fail(row.id, `Could not prepare: ${err}${prep.body?.missing ? ` (${prep.body.missing.join(', ')})` : ''}`, true);
            continue;
          }
          // transient (AI down, 5xx...): count the attempt, give up after MAX_ATTEMPTS
          const attempts = (row.retry_count ?? 0) + 1;
          if (attempts >= MAX_ATTEMPTS) await fail(row.id, `Could not prepare after ${attempts} tries: ${err ?? prep.status}`, true);
          else {
            await supabase.from('job_applications').update({ application_status: 'retrying', retry_count: attempts, error_message: `prepare: ${err ?? prep.status}` }).eq('id', row.id);
            stats.retried++;
          }
          continue;
        }
      }

      // 2) send
      const send = await call('send-application', { applicationId: row.id });
      if (send.status === 200 && send.body?.status === 'sent') stats.sent++;
      else if (send.status === 429) { cappedUsers.add(row.user_id); stats.skipped++; }
      else if (send.status === 503) return json({ ...stats, error: 'email_not_configured' }, 503);
      else stats.retried++; // send-application already recorded retry/failed state on the row
    }

    return json({ success: true, ...stats, ms: Date.now() - started });
  } catch (e: any) {
    console.error('process-auto-applications error:', e);
    return json({ error: 'internal_error', detail: String(e?.message ?? e).slice(0, 200), ...stats }, 500);
  }
});
