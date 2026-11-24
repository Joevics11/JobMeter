-- Sends the daily recruiter digest at 21:00 Lagos time (20:00 UTC). Already applied to the live project.
-- The function needs a RESEND_API_KEY secret (Supabase > Edge Functions > Secrets).
SELECT cron.unschedule('daily-application-digest')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-application-digest');

SELECT cron.schedule(
  'daily-application-digest',
  '0 20 * * *',
  $cmd$select net.http_post(url:='https://qyuzuooxenyjqnjplrya.supabase.co/functions/v1/daily-application-digest', body:='{}'::jsonb, headers:='{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds:=60000)$cmd$
);
