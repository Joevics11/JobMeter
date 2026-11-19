-- When a submission is published, the trigger below links the new job back to its submission
-- and copies the recruiter fields. It copied apply_in_app and the screening settings but NOT
-- listing_type, so a volunteer submission would have been published as a normal job.
-- This adds listing_type to the copy. Everything else in the function is unchanged.
CREATE OR REPLACE FUNCTION public.backfill_recruiter_job_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
declare
  match_row user_submitted_jobs%rowtype;
begin
  if new.posted_by_user_id is not null then
    return new;
  end if;
  if new.duplicate_check is null or new.duplicate_check->>'hash' is null then
    return new;
  end if;

  select * into match_row
  from user_submitted_jobs
  where duplicate_check->>'hash' = new.duplicate_check->>'hash'
    and apply_in_app = true
    and user_id is not null
  order by created_at desc
  limit 1;

  if found then
    new.posted_by_user_id := match_row.user_id;
    new.apply_in_app := match_row.apply_in_app;
    new.listing_type := match_row.listing_type;
    new.screening_enabled := match_row.screening_enabled;
    new.screening_mode := match_row.screening_mode;
    new.screening_pass_mark := match_row.screening_pass_mark;
    new.screening_mcq_count := match_row.screening_mcq_count;
    new.screening_duration_minutes := match_row.screening_duration_minutes;
    new.screening_includes_written := match_row.screening_includes_written;
    new.screening_written_count := match_row.screening_written_count;
  end if;

  return new;
end;
$function$;
