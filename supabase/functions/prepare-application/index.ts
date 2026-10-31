// Edge Function: prepare-application
//
// Builds a complete, personalised application package for ONE user + ONE email-apply job:
//   1. loads the user's profile (onboarding_data) and the job
//   2. one Gemini call rewords the CV for this job and writes a short cover email (hard-guarded: reword only)
//   3. renders the CV as a .docx (no PDF service), stores it in the private `application-documents` bucket
//   4. saves everything on a job_applications row (status 'pending', prepared_at set)
// It does NOT send anything. `send-application` sends; the "open my email app" option just uses the returned mailto.
//
// Callers: a signed-in user (acts only for themselves) or the service role (queue/cron; passes userId in the body).
// Body: { jobId: string, method?: 'one_click' | 'assisted' | 'auto', userId?: string (service only), force?: boolean }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { callGeminiJSON } from './gemini.ts';
import {
  base64ToBytes, companyName, corsHeaders, isValidEmail, json, parseRecipient, resolveCaller, safeDisplayName,
} from './common.ts';
import { mapOnboardingToCVData } from './cvdata.ts';
import { applyTailoring, buildPrompt, fallbackParagraphs } from './tailor.ts';
import { buildCvDocxBase64 } from './cvdocx.ts';
import { buildBodyHtml, buildBodyText, buildMailto, buildSubject } from './email.ts';

const BUCKET = 'application-documents';
const PREPARE_DAILY_LIMIT = 40; // Gemini cost guard per user
const METHODS = ['one_click', 'assisted', 'auto'];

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

    const body = await req.json().catch(() => ({}));
    const jobId = typeof body.jobId === 'string' ? body.jobId : '';
    const method = METHODS.includes(body.method) ? body.method : 'one_click';
    const force = body.force === true;
    if (!jobId) return json({ error: 'missing_jobId' }, 400);

    let userId: string | null;
    if (caller.service) {
      userId = typeof body.userId === 'string' ? body.userId : null;
      if (!userId) return json({ error: 'missing_userId' }, 400);
    } else {
      userId = caller.userId;
      if (method === 'auto') return json({ error: 'forbidden_method' }, 403);
    }

    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    // ---- job ----
    const { data: job, error: jobErr } = await supabase
      .from('jobs')
      .select('id, title, company, location, description, responsibilities, qualifications, skills_required, application, status, deadline')
      .eq('id', jobId)
      .maybeSingle();
    if (jobErr) throw new Error(`job lookup failed: ${jobErr.message}`);
    if (!job) return json({ error: 'job_not_found' }, 404);
    if (job.status !== 'active') return json({ error: 'job_closed' }, 409);
    if (job.deadline && job.deadline < new Date().toISOString().slice(0, 10)) return json({ error: 'job_closed' }, 409);

    const recipient = parseRecipient(job.application?.email);
    if (!recipient) return json({ error: 'no_apply_email' }, 422);

    // ---- existing application? ----
    const { data: existing } = await supabase
      .from('job_applications')
      .select('*')
      .eq('user_id', userId)
      .eq('job_id', jobId)
      .maybeSingle();

    if (existing && ['sent', 'processing'].includes(existing.application_status)) {
      return json({ error: 'already_applied', status: existing.application_status, applicationId: existing.id }, 409);
    }
    const recentlyPrepared = existing?.prepared_at && Date.now() - new Date(existing.prepared_at).getTime() < 60_000;
    if (existing?.prepared_at && (!force || recentlyPrepared) && existing.application_email === recipient) {
      return json(await packageResponse(supabase, existing, method));
    }

    // ---- profile ----
    const { data: onboarding } = await supabase.from('onboarding_data').select('*').eq('user_id', userId).maybeSingle();
    if (!onboarding) return json({ error: 'profile_incomplete', missing: ['profile'] }, 422);

    const { data: profile } = await supabase.from('profiles').select('email, full_name').eq('id', userId).maybeSingle();

    const cv = mapOnboardingToCVData(onboarding);
    if (!cv.personalDetails.name) cv.personalDetails.name = profile?.full_name || '';
    const replyTo = [onboarding.cv_email, profile?.email].find((e) => isValidEmail(e)) as string | undefined;
    if (replyTo && !cv.personalDetails.email) cv.personalDetails.email = replyTo;

    const missing: string[] = [];
    if (!cv.personalDetails.name) missing.push('name');
    if (!replyTo) missing.push('email');
    if (!(cv.experience?.length || cv.education?.length) ) missing.push('experience_or_education');
    if (!cv.skills?.length) missing.push('skills');
    if (missing.length) return json({ error: 'profile_incomplete', missing }, 422);

    // ---- AI tailoring (cost-guarded) ----
    const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
    const { count: preparedToday } = await supabase
      .from('job_applications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('prepared_at', dayStart.toISOString());
    if ((preparedToday ?? 0) >= PREPARE_DAILY_LIMIT) return json({ error: 'daily_limit_reached' }, 429);

    const warnings: string[] = [];
    let tailored = { cv, paragraphs: fallbackParagraphs(cv, job), aiTailored: false, warnings: [] as string[] };
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    try {
      if (!apiKey) throw new Error('GEMINI_API_KEY not set');
      const ai = await callGeminiJSON(buildPrompt(cv, job), apiKey, { temperature: 0.4, maxTokens: 3500, timeoutMs: 45000 });
      tailored = applyTailoring(cv, ai, job);
    } catch (e: any) {
      warnings.push(`ai_failed: ${String(e?.message ?? e).slice(0, 160)}`);
      // Automatic sending must not fall back to a generic application; the queue retries later.
      if (method === 'auto') return json({ error: 'ai_unavailable', detail: warnings[0] }, 502);
    }
    warnings.push(...tailored.warnings);

    // ---- documents ----
    const finalCv = tailored.cv;
    const docxB64 = await buildCvDocxBase64(finalCv);
    const safeName = safeDisplayName(finalCv.personalDetails.name).replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'CV';
    const fileName = `${safeName}_CV.docx`;
    const filePath = `${userId}/${jobId}.docx`;
    const up = await supabase.storage.from(BUCKET).upload(filePath, base64ToBytes(docxB64), {
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      upsert: true,
    });
    if (up.error) throw new Error(`storage upload failed: ${up.error.message}`);

    const subject = buildSubject(job.title, finalCv.personalDetails.name);
    const bodyText = buildBodyText(finalCv, job, tailored.paragraphs);
    const bodyHtml = buildBodyHtml(finalCv, job, tailored.paragraphs);
    const now = new Date().toISOString();

    const fields = {
      application_method: method,
      application_email: recipient,
      reply_to: replyTo,
      subject,
      body_text: bodyText,
      body_html: bodyHtml,
      tailored_cv: finalCv,
      cv_file_path: filePath,
      cv_file_name: fileName,
      generation_meta: { ai_tailored: tailored.aiTailored, warnings, generated_at: now },
      prepared_at: now,
      cv_generated_at: now,
      cover_letter_generated_at: now,
      application_status: 'pending',
      error_message: null,
    };

    let row: any;
    if (existing) {
      const { data, error } = await supabase
        .from('job_applications')
        .update(fields)
        .eq('id', existing.id)
        .in('application_status', ['pending', 'failed', 'retrying'])
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`update failed: ${error.message}`);
      if (!data) return json({ error: 'already_applied' }, 409);
      row = data;
    } else {
      const { data, error } = await supabase
        .from('job_applications')
        .insert({ user_id: userId, job_id: jobId, ...fields })
        .select('*')
        .single();
      if (error) {
        if ((error as any).code === '23505') return json({ error: 'conflict_retry' }, 409);
        throw new Error(`insert failed: ${error.message}`);
      }
      row = data;
    }

    return json(await packageResponse(supabase, row, method));
  } catch (error: any) {
    console.error('prepare-application error:', error);
    return json({ error: 'internal_error', detail: String(error?.message ?? error).slice(0, 200) }, 500);
  }
});

async function packageResponse(supabase: any, row: any, method: string) {
  const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(row.cv_file_path, 3600);
  return {
    success: true,
    applicationId: row.id,
    status: row.application_status,
    recipient: row.application_email,
    replyTo: row.reply_to,
    subject: row.subject,
    bodyText: row.body_text,
    bodyHtml: row.body_html,
    cv: { fileName: row.cv_file_name, downloadUrl: signed?.signedUrl ?? null, data: row.tailored_cv },
    // For the "open my email app" option. mailto: cannot attach files, so the client downloads the CV file alongside.
    mailto: buildMailto(row.application_email, row.subject, row.body_text),
    aiTailored: row.generation_meta?.ai_tailored ?? false,
    warnings: row.generation_meta?.warnings ?? [],
    method: row.application_method,
  };
}
