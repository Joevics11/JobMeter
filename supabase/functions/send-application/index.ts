// Edge Function: send-application
//
// Sends an application that `prepare-application` already built, through Resend:
//   From: "<Applicant> via JobMeter" <RESEND_FROM_EMAIL>   Reply-To: the applicant   Attachment: the CV (.docx)
//
// Safe by construction:
//   - atomic claim (pending/retrying/failed -> processing) so two runs can never send the same application twice
//   - Resend Idempotency-Key, so a retry after a network timeout cannot double-send
//   - recipient comes from the stored, validated row (single address only), never from the request
//   - per-user daily cap, job re-checked as still open, retries capped at 3
//   - APPLICATION_EMAIL_REDIRECT_TO (secret): when set, EVERY email goes to that address instead (for safe testing)
//
// Callers: a signed-in user (own applications only) or the service role (queue/cron).
// Body: { applicationId: string }
// Secrets: RESEND_API_KEY, RESEND_FROM_EMAIL (e.g. apply@mail.yourdomain.com, a domain verified in Resend)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { bytesToBase64, companyName, corsHeaders, json, resolveCaller, safeDisplayName } from './common.ts';

const BUCKET = 'application-documents';
const MAX_ATTEMPTS = 3;
const USER_DAILY_CAP = 25;       // hard ceiling for any user-triggered send
const AUTO_DEFAULT_DAILY_CAP = 5; // when auto mode has no settings row

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const oneLine = (s: string, n: number) => (s || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceKey) throw new Error('Missing Supabase configuration');

    const caller = await resolveCaller(req, supabaseUrl, anonKey, serviceKey);
    if (!caller) return json({ error: 'unauthorized' }, 401);

    const { applicationId } = await req.json().catch(() => ({}));
    if (typeof applicationId !== 'string' || !applicationId) return json({ error: 'missing_applicationId' }, 400);

    const resendKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('RESEND_FROM_EMAIL');
    if (!resendKey || !fromEmail) return json({ error: 'email_not_configured' }, 503);
    const redirectTo = Deno.env.get('APPLICATION_EMAIL_REDIRECT_TO') || null;

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const { data: app, error: appErr } = await supabase.from('job_applications').select('*').eq('id', applicationId).maybeSingle();
    if (appErr) throw new Error(`lookup failed: ${appErr.message}`);
    if (!app || (!caller.service && app.user_id !== caller.userId)) return json({ error: 'not_found' }, 404);

    if (app.application_status === 'sent') return json({ success: true, status: 'sent', alreadySent: true, messageId: app.provider_message_id });
    if (app.application_status === 'processing') return json({ error: 'in_progress' }, 409);
    if (!app.prepared_at || !app.cv_file_path || !app.application_email || !app.subject || !app.body_html) {
      return json({ error: 'not_prepared' }, 409);
    }
    if ((app.retry_count ?? 0) >= MAX_ATTEMPTS) return json({ error: 'max_attempts_reached' }, 409);

    // ---- job must still be open ----
    const { data: job } = await supabase.from('jobs').select('id, title, company, status, deadline').eq('id', app.job_id).maybeSingle();
    if (!job || job.status !== 'active' || (job.deadline && job.deadline < new Date().toISOString().slice(0, 10))) {
      await markFailed(supabase, app, 'Job is no longer open', true);
      return json({ error: 'job_closed' }, 409);
    }

    // ---- daily cap ----
    let cap = USER_DAILY_CAP;
    if (app.application_method === 'auto') {
      const { data: s } = await supabase.from('auto_apply_settings').select('daily_cap').eq('user_id', app.user_id).maybeSingle();
      cap = s?.daily_cap ?? AUTO_DEFAULT_DAILY_CAP;
    }
    const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
    const { count } = await supabase
      .from('job_applications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', app.user_id)
      .eq('application_status', 'sent')
      .gte('sent_at', dayStart.toISOString());
    if ((count ?? 0) >= cap) return json({ error: 'daily_cap_reached', cap }, 429);

    // ---- atomic claim ----
    const { data: claimed } = await supabase
      .from('job_applications')
      .update({ application_status: 'processing' })
      .eq('id', app.id)
      .in('application_status', ['pending', 'retrying', 'failed'])
      .select('id, retry_count')
      .maybeSingle();
    if (!claimed) return json({ error: 'in_progress' }, 409);
    const attempt = claimed.retry_count ?? 0;

    // ---- attachment ----
    const file = await supabase.storage.from(BUCKET).download(app.cv_file_path);
    if (file.error || !file.data) {
      await markFailed(supabase, app, `CV file missing: ${file.error?.message ?? 'unknown'}`, true);
      return json({ error: 'cv_file_missing' }, 500);
    }
    const attachment = bytesToBase64(new Uint8Array(await file.data.arrayBuffer()));

    // ---- build + send via Resend ----
    const displayName = safeDisplayName(app.tailored_cv?.personalDetails?.name || '') || 'Applicant';
    const footerText = `\n\n--\nSent on behalf of ${oneLine(displayName, 60)} via JobMeter. Replies go directly to the applicant.`;
    const footerHtml = `<p style="margin:18px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#888">Sent on behalf of ${esc(oneLine(displayName, 60))} via JobMeter. Replies go directly to the applicant.</p>`;

    let to = app.application_email as string;
    let subject = app.subject as string;
    let html = (app.body_html as string) + footerHtml;
    let text = (app.body_text as string) + footerText;
    if (redirectTo) {
      subject = `[TEST for ${to}] ${subject}`;
      to = redirectTo;
    }

    let response: Response | null = null;
    let networkError: string | null = null;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `application-${app.id}-${attempt}`,
        },
        body: JSON.stringify({
          from: `${displayName} via JobMeter <${fromEmail}>`,
          to: [to],
          reply_to: app.reply_to,
          subject,
          html,
          text,
          attachments: [{ filename: app.cv_file_name || 'CV.docx', content: attachment }],
          tags: [{ name: 'application_id', value: app.id }],
        }),
        signal: AbortSignal.timeout(25000),
      });
    } catch (e: any) {
      networkError = String(e?.message ?? e).slice(0, 200);
    }

    if (networkError || !response) {
      // Outcome unknown. Keep the same idempotency key (attempt unchanged) so a retry cannot double-send.
      await supabase.from('job_applications').update({
        application_status: 'retrying', error_message: `Network: ${networkError}`, delivery_updated_at: new Date().toISOString(),
      }).eq('id', app.id);
      return json({ error: 'network_error', retryable: true }, 502);
    }

    const result = await response.json().catch(() => ({}));
    if (response.ok && result?.id) {
      await supabase.from('job_applications').update({
        application_status: 'sent',
        provider: 'resend',
        provider_message_id: result.id,
        delivery_status: 'sent',
        delivery_updated_at: new Date().toISOString(),
        sent_at: new Date().toISOString(),
        error_message: null,
      }).eq('id', app.id);
      await supabase.from('application_notifications').insert({
        user_id: app.user_id, job_id: app.job_id, application_id: app.id,
        notification_type: 'application_sent',
        message: `Application sent to ${companyName(job.company) || 'the employer'} for ${oneLine(job.title, 90)}`,
      });
      return json({ success: true, status: 'sent', messageId: result.id, redirected: !!redirectTo });
    }

    const msg = `Resend ${response.status}: ${String(result?.message ?? result?.name ?? 'error').slice(0, 180)}`;
    const retryable = response.status === 429 || response.status >= 500;
    const nextAttempt = attempt + 1;
    if (retryable && nextAttempt < MAX_ATTEMPTS) {
      await supabase.from('job_applications').update({
        application_status: 'retrying', retry_count: nextAttempt, error_message: msg, delivery_updated_at: new Date().toISOString(),
      }).eq('id', app.id);
      return json({ error: 'send_failed_retrying', detail: msg }, 502);
    }
    await markFailed(supabase, app, msg, false, nextAttempt);
    return json({ error: 'send_failed', detail: msg }, 502);
  } catch (error: any) {
    console.error('send-application error:', error);
    return json({ error: 'internal_error', detail: String(error?.message ?? error).slice(0, 200) }, 500);
  }
});

async function markFailed(supabase: any, app: any, message: string, quiet: boolean, retryCount?: number) {
  await supabase.from('job_applications').update({
    application_status: 'failed',
    error_message: message,
    ...(retryCount !== undefined ? { retry_count: retryCount } : {}),
    delivery_updated_at: new Date().toISOString(),
  }).eq('id', app.id);
  if (!quiet) {
    await supabase.from('application_notifications').insert({
      user_id: app.user_id, job_id: app.job_id, application_id: app.id,
      notification_type: 'application_failed', message: 'We could not send your application. You can try again.',
    });
  }
}
