// Supabase Edge Function: daily-application-digest
// Run once a day by pg_cron (21:00 Lagos). Sends each recruiter ONE email listing how many new
// in-app applications they received, and only if they received some. Applicants are never emailed.
// Who gets an email (and the 20-hour minimum gap between emails) is decided in the database by
// get_application_digest(), so calling this function more often can't send extra emails.
// POST {"dryRun": true} reports what would be sent without sending anything.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const FROM_EMAIL = Deno.env.get('NOTIFY_FROM_EMAIL') || 'JobMeter <no-reply@jobmeter.app>';
const SITE_URL = Deno.env.get('NEXT_PUBLIC_SITE_URL') || 'https://jobmeter.app';

interface DigestJob { job_id: string; title: string; count: number }
interface DigestRow { poster_id: string; email: string; full_name: string | null; total: number; jobs: DigestJob[] }

const esc = (s: string) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildEmail(row: DigestRow): { subject: string; html: string } {
  const n = row.total;
  const subject = `You received ${n} new application${n === 1 ? '' : 's'} today on JobMeter`;
  const firstName = (row.full_name || '').trim().split(/\s+/)[0];

  const jobRows = row.jobs
    .map(
      (j) => `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E5E7EB; font-size: 14px;">${esc(j.title)}</td>
          <td style="padding: 10px 12px; border-bottom: 1px solid #E5E7EB; font-size: 14px; text-align: right;"><strong>${j.count}</strong></td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E5E7EB; font-size: 14px; text-align: right;">
            <a href="${SITE_URL}/dashboard/recruiter/jobs/${j.job_id}/applicants" style="color: #1D4ED8; text-decoration: none; font-weight: 600;">View</a>
          </td>
        </tr>`
    )
    .join('');

  const html = `
    <div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 520px; margin: 0 auto; color: #111827;">
      <h2 style="margin-bottom: 8px;">${n} new application${n === 1 ? '' : 's'} today</h2>
      <p style="font-size: 15px; line-height: 1.5; margin-top: 0;">
        ${firstName ? `Hi ${esc(firstName)}, here` : 'Here'} is your applications update for today.
      </p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
        <thead>
          <tr>
            <th style="text-align: left; font-size: 12px; color: #6B7280; font-weight: 600; padding-bottom: 6px;">Job</th>
            <th style="text-align: right; font-size: 12px; color: #6B7280; font-weight: 600; padding: 0 12px 6px;">New</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${jobRows}</tbody>
      </table>
      <a href="${SITE_URL}/dashboard/recruiter/jobs"
         style="display: inline-block; margin-top: 20px; padding: 10px 20px; background: #1D4ED8; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
        View all applicants
      </a>
      <p style="font-size: 12px; color: #6B7280; margin-top: 32px;">
        You get one email a day, and only on days you receive applications. You're receiving this because you posted a job on JobMeter.
      </p>
    </div>
  `;
  return { subject, html };
}

async function sendResendEmail(apiKey: string, to: string, subject: string, html: string) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM_EMAIL, to: [to], subject, html }),
  });
  if (!res.ok) {
    throw new Error(`Resend API error (${res.status}): ${await res.text()}`);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const dryRun = body?.dryRun === true;

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data, error } = await supabase.rpc('get_application_digest');
    if (error) throw new Error(`get_application_digest failed: ${error.message}`);

    const rows: DigestRow[] = data || [];
    const apiKey = Deno.env.get('RESEND_API_KEY');

    if (dryRun) {
      return json({
        dryRun: true,
        resendConfigured: !!apiKey,
        recipients: rows.length,
        totalApplications: rows.reduce((sum, r) => sum + r.total, 0),
      });
    }

    if (rows.length === 0) return json({ sent: 0, failed: 0, message: 'No new applications, nothing to send' });
    if (!apiKey) throw new Error('RESEND_API_KEY not configured');

    let sent = 0;
    const failures: string[] = [];
    for (const row of rows) {
      try {
        const { subject, html } = buildEmail(row);
        await sendResendEmail(apiKey, row.email, subject, html);
        await supabase.from('application_digest_log').insert({ poster_id: row.poster_id, application_count: row.total });
        sent++;
      } catch (err) {
        console.error('digest send failed for', row.poster_id, err);
        failures.push(row.poster_id);
      }
      await new Promise((r) => setTimeout(r, 600)); // stay under Resend's per-second limit
    }

    return json({ sent, failed: failures.length });
  } catch (err) {
    console.error('daily-application-digest error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
