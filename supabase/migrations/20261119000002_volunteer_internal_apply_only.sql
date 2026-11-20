-- Volunteer / Trainee listings can only be applied for inside Jobmeter. Whatever path a
-- volunteer listing takes (form, edit, AI parsing, publishing), this trigger forces
-- apply_in_app = true and strips every external way to apply (email, URL, phone and any
-- free-text apply instruction). It is named zz_* so it runs after the other BEFORE triggers.
CREATE OR REPLACE FUNCTION public.enforce_volunteer_internal_apply()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.listing_type = 'volunteer' THEN
    NEW.apply_in_app := true;
    NEW.application := jsonb_build_object('url', null, 'email', null, 'phone', null, 'method', 'in-app');
    NEW.apply_instruction := null;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zz_volunteer_internal_only ON public.user_submitted_jobs;
CREATE TRIGGER zz_volunteer_internal_only
  BEFORE INSERT OR UPDATE ON public.user_submitted_jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_volunteer_internal_apply();

DROP TRIGGER IF EXISTS zz_volunteer_internal_only ON public.jobs;
CREATE TRIGGER zz_volunteer_internal_only
  BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_volunteer_internal_apply();
