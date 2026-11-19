-- Hardening for job-posting billing and limits.
--
-- 1. Browser sessions (anon / authenticated) can no longer change the columns that
--    grant money or power: profiles.role, profiles.extra_job_slots, the featured_*
--    columns on jobs, or any row in user_subscriptions / payment_transactions.
--    The service role (our server routes, webhooks, edge functions) and admins are
--    unaffected.
-- 2. The active-job limit is enforced inside the database when a submission is
--    inserted, under a per-user lock. That closes the race where parallel requests
--    all pass the check, and it also covers calls that skip the Next.js proxy.
--    A single-post credit (profiles.extra_job_slots) is consumed here, atomically.
-- 3. expire_jobs() (already scheduled by the job-expiry function) now also closes
--    live jobs that exceed the owner's cap once a paid plan has lapsed
--    (3-day grace period).
--
-- Every block fails open on an unexpected error, so a schema surprise never stops
-- submissions or the existing expiry run.

-- ---------------------------------------------------------------------------
-- helper: is the current caller a browser session (not service role / SQL editor)?
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_client_session()
RETURNS boolean
LANGUAGE sql STABLE
AS $$ SELECT coalesce(auth.role(), '') IN ('anon', 'authenticated') $$;

CREATE OR REPLACE FUNCTION public.is_admin_session()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
$$;

-- ---------------------------------------------------------------------------
-- 1a. profiles: role and extra_job_slots can't be set from the browser
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.is_client_session() AND NOT public.is_admin_session() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role = 'admin' THEN
        RAISE EXCEPTION 'Not allowed to create an admin profile';
      END IF;
      NEW.extra_job_slots := 0;
    ELSE
      NEW.role := OLD.role;
      NEW.extra_job_slots := OLD.extra_job_slots;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER protect_profile_sensitive_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- ---------------------------------------------------------------------------
-- 1b. jobs: featured placement, ownership and re-opening are server-only
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_job_billing_columns()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.is_client_session() AND NOT public.is_admin_session() THEN
    NEW.is_featured := OLD.is_featured;
    NEW.featured_at := OLD.featured_at;
    NEW.featured_until := OLD.featured_until;
    NEW.posted_by_user_id := OLD.posted_by_user_id;
    -- a closed/expired job can't be flipped back to active from the browser
    -- (that would dodge the active-job limit)
    IF OLD.status IN ('closed', 'expired') AND NEW.status = 'active' THEN
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_job_billing_columns ON public.jobs;
CREATE TRIGGER protect_job_billing_columns
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.protect_job_billing_columns();

-- ---------------------------------------------------------------------------
-- 1c. user_subscriptions / payment_transactions: written by the server only
--     (the browser only ever reads user_subscriptions)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.block_client_writes()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF public.is_client_session() AND NOT public.is_admin_session() THEN
    RAISE EXCEPTION 'This table can only be changed by the server';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS block_client_writes ON public.user_subscriptions;
CREATE TRIGGER block_client_writes
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.block_client_writes();

DROP TRIGGER IF EXISTS block_client_writes ON public.payment_transactions;
CREATE TRIGGER block_client_writes
  BEFORE INSERT OR UPDATE OR DELETE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.block_client_writes();

-- ---------------------------------------------------------------------------
-- 2. Active-job limit, enforced on every new submission
--    cap: unlimited plan = no cap; basic = 3; starter / free = 1
--    (same numbers as lib/constants/jobPricing.ts)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_job_limit_on_submission()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_allowed   boolean := true;
  v_role      text;
  v_unlimited boolean := false;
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

    -- one submission at a time per user, so parallel requests can't all pass
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 42));

    SELECT coalesce(bool_or(plan_type = 'job_posting_unlimited'), false),
           coalesce(bool_or(plan_type = 'job_posting_basic'), false)
      INTO v_unlimited, v_basic
      FROM public.user_subscriptions
     WHERE user_id = NEW.user_id
       AND is_active
       AND expires_at > now()
       AND plan_type IN ('job_posting_starter', 'job_posting_basic', 'job_posting_unlimited');

    IF v_unlimited THEN
      RETURN NEW;
    END IF;

    v_cap := CASE WHEN v_basic THEN 3 ELSE 1 END;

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
      -- over the cap: a single-post credit lets it through (and is used up here)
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

DROP TRIGGER IF EXISTS enforce_job_limit_on_submission ON public.user_submitted_jobs;
CREATE TRIGGER enforce_job_limit_on_submission
  BEFORE INSERT ON public.user_submitted_jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_job_limit_on_submission();

-- ---------------------------------------------------------------------------
-- 3. When a paid plan lapses, live jobs over the owner's cap are closed
--    (newest jobs are kept). Only users who have ever had a job-posting plan are
--    considered, so single-post credits and free users are untouched.
-- ---------------------------------------------------------------------------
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
                             AND s.expires_at > now() - interval '3 days') THEN NULL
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
     WHERE id IN (SELECT id FROM ranked WHERE cap IS NOT NULL AND rn > cap)
    RETURNING 1
  )
  SELECT count(*) INTO closed_count FROM closed;

  RETURN closed_count;
END;
$$;

-- keep the live expiry rules (deadline passed, or no deadline and older than 45 days),
-- then enforce plan caps (a failure there never fails the run)
CREATE OR REPLACE FUNCTION public.expire_jobs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  expired_count integer;
BEGIN
  UPDATE jobs
  SET status = 'expired'
  WHERE status = 'active'
    AND (
      (deadline IS NOT NULL AND deadline < CURRENT_DATE)
      OR (deadline IS NULL AND created_at < now() - interval '45 days')
    );

  GET DIAGNOSTICS expired_count = ROW_COUNT;

  BEGIN
    PERFORM public.enforce_job_plan_limits();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'enforce_job_plan_limits failed: %', SQLERRM;
  END;

  RETURN expired_count;
END;
$$;
