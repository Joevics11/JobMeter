-- There is no unlimited job-posting plan any more. The stored plan_type
-- 'job_posting_unlimited' now means the 20-active-jobs plan (kept so the existing
-- plan_type CHECK constraint doesn't need to change). Free / starter = 1, basic = 3, bulk = 20.

CREATE OR REPLACE FUNCTION public.enforce_job_limit_on_submission()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_allowed   boolean := true;
  v_role      text;
  v_bulk      boolean := false;
  v_basic     boolean := false;
  v_cap       integer;
  v_active    integer := 0;
  v_pending   integer := 0;
  v_credits   integer := 0;
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    SELECT role INTO v_role FROM public.profiles WHERE id = NEW.user_id;
    IF v_role = 'admin' THEN
      RETURN NEW;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 42));

    SELECT coalesce(bool_or(plan_type = 'job_posting_unlimited'), false),
           coalesce(bool_or(plan_type = 'job_posting_basic'), false)
      INTO v_bulk, v_basic
      FROM public.user_subscriptions
     WHERE user_id = NEW.user_id
       AND is_active
       AND expires_at > now()
       AND plan_type IN ('job_posting_starter', 'job_posting_basic', 'job_posting_unlimited');

    v_cap := CASE WHEN v_bulk THEN 20 WHEN v_basic THEN 3 ELSE 1 END;

    SELECT count(*) INTO v_active
      FROM public.jobs
     WHERE posted_by_user_id = NEW.user_id AND status = 'active';

    SELECT count(*) INTO v_pending
      FROM public.user_submitted_jobs s
     WHERE s.user_id = NEW.user_id
       AND s.status IN ('pending', 'processing', 'ai_processed')
       AND (
         s.duplicate_check->>'hash' IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.jobs j
            WHERE j.posted_by_user_id = NEW.user_id
              AND j.status = 'active'
              AND j.duplicate_check->>'hash' = s.duplicate_check->>'hash'
         )
       );

    IF v_active + v_pending >= v_cap THEN
      UPDATE public.profiles
         SET extra_job_slots = extra_job_slots - 1
       WHERE id = NEW.user_id AND coalesce(extra_job_slots, 0) > 0
      RETURNING extra_job_slots INTO v_credits;

      IF NOT FOUND THEN
        v_allowed := false;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'enforce_job_limit_on_submission failed open: %', SQLERRM;
    v_allowed := true;
  END;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'JOB_LIMIT_REACHED: You have reached your active job limit.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_job_plan_limits()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  closed_count integer := 0;
BEGIN
  WITH plan_users AS (
    SELECT DISTINCT user_id
      FROM public.user_subscriptions
     WHERE plan_type IN ('job_posting_starter', 'job_posting_basic', 'job_posting_unlimited')
  ),
  caps AS (
    SELECT u.user_id,
           CASE
             WHEN EXISTS (SELECT 1 FROM public.user_subscriptions s
                           WHERE s.user_id = u.user_id AND s.is_active
                             AND s.plan_type = 'job_posting_unlimited'
                             AND s.expires_at > now() - interval '3 days') THEN 20
             WHEN EXISTS (SELECT 1 FROM public.user_subscriptions s
                           WHERE s.user_id = u.user_id AND s.is_active
                             AND s.plan_type = 'job_posting_basic'
                             AND s.expires_at > now() - interval '3 days') THEN 3
             ELSE 1
           END AS cap
      FROM plan_users u
  ),
  ranked AS (
    SELECT j.id, c.cap,
           row_number() OVER (PARTITION BY j.posted_by_user_id ORDER BY j.created_at DESC NULLS LAST) AS rn
      FROM public.jobs j
      JOIN caps c ON c.user_id = j.posted_by_user_id
     WHERE j.status = 'active'
  ),
  closed AS (
    UPDATE public.jobs
       SET status = 'closed', is_featured = false, featured_until = NULL, updated_at = now()
     WHERE id IN (SELECT id FROM ranked WHERE rn > cap)
    RETURNING 1
  )
  SELECT count(*) INTO closed_count FROM closed;

  RETURN closed_count;
END;
$$;
