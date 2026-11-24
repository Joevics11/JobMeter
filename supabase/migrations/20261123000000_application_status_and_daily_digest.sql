-- 1. Application status the recruiter sets and the applicant sees.
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'applied',
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz;

ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE public.applications
  ADD CONSTRAINT applications_status_check
  CHECK (status IN ('applied', 'viewed', 'shortlisted', 'not_selected'));

-- 2. The old per-application email trigger depended on two database settings that were never
--    set, so it never sent anything. It is replaced by one digest email per recruiter per day.
DROP TRIGGER IF EXISTS applications_after_insert_notify ON public.applications;
DROP FUNCTION IF EXISTS public.notify_job_poster_on_application();

-- 3. Log of digest emails (one row per email sent). Server-side only: RLS on, no policies.
CREATE TABLE IF NOT EXISTS public.application_digest_log (
  id bigserial PRIMARY KEY,
  poster_id uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  application_count integer NOT NULL
);
CREATE INDEX IF NOT EXISTS application_digest_log_poster_sent_idx
  ON public.application_digest_log (poster_id, sent_at DESC);
ALTER TABLE public.application_digest_log ENABLE ROW LEVEL SECURITY;

-- 4. Who should get a digest right now, and what to put in it: posters with new in-app
--    applications in the last 24 hours (and since their previous digest), not emailed in the
--    last 20 hours. Only people who actually have applications are returned.
CREATE OR REPLACE FUNCTION public.get_application_digest()
RETURNS TABLE (poster_id uuid, email text, full_name text, total integer, jobs jsonb)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH last_sent AS (
    SELECT l.poster_id, max(l.sent_at) AS sent_at
      FROM public.application_digest_log l
     GROUP BY l.poster_id
  ),
  new_apps AS (
    SELECT j.posted_by_user_id AS poster_id, j.id AS job_id, j.title, count(*) AS n
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      LEFT JOIN last_sent ls ON ls.poster_id = j.posted_by_user_id
     WHERE a.application_method = 'in_app'
       AND j.posted_by_user_id IS NOT NULL
       AND a.created_at > greatest(coalesce(ls.sent_at, '-infinity'::timestamptz), now() - interval '24 hours')
       AND (ls.sent_at IS NULL OR ls.sent_at < now() - interval '20 hours')
     GROUP BY j.posted_by_user_id, j.id, j.title
  )
  SELECT n.poster_id, p.email, p.full_name, sum(n.n)::integer,
         jsonb_agg(jsonb_build_object('job_id', n.job_id, 'title', n.title, 'count', n.n) ORDER BY n.n DESC)
    FROM new_apps n
    JOIN public.profiles p ON p.id = n.poster_id
   WHERE p.email IS NOT NULL
   GROUP BY n.poster_id, p.email, p.full_name;
$$;

REVOKE ALL ON FUNCTION public.get_application_digest() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_application_digest() TO service_role;
