-- NOT applied yet. Run this only AFTER:
--   1. prepare-application, send-application and process-auto-applications are deployed
--      (verify_jwt = false for all three: they authenticate inside the code)
--   2. these function secrets are set: RESEND_API_KEY, RESEND_FROM_EMAIL, AUTO_APPLY_CRON_SECRET
--      (optional while testing: APPLICATION_EMAIL_REDIRECT_TO = your own address, so nothing reaches employers)
--   3. the same secret value is stored in Vault (replace the placeholder, run once):
--        select vault.create_secret('<same value as AUTO_APPLY_CRON_SECRET>', 'auto_apply_cron_secret');

select cron.schedule(
  'process-auto-applications',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://qyuzuooxenyjqnjplrya.supabase.co/functions/v1/process-auto-applications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'auto_apply_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);

-- To stop auto mode globally at any time:  select cron.unschedule('process-auto-applications');
