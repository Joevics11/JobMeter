-- Already applied to the live project via the Supabase MCP (2026-10-31). Kept so the repo matches the database.
-- Queues applications for users who switched auto apply on: new matches >= their minimum score, on open jobs that
-- have an apply email, never already applied to, at most (daily_cap - already queued today) per user.
-- Does nothing for users without a settings row / consent. p_dry_run = true only counts.
create or replace function public.enqueue_auto_applications(p_dry_run boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if not p_dry_run then
    update job_applications
       set application_status = 'failed', error_message = 'Expired before it could be sent', retry_count = greatest(retry_count, 3)
     where application_method = 'auto'
       and application_status in ('pending', 'retrying')
       and created_at < now() - interval '3 days';
  end if;

  with used as (
    select user_id, count(*) n
      from job_applications
     where application_method = 'auto' and created_at >= date_trunc('day', now() at time zone 'utc')
     group by user_id
  ),
  cand as (
    select s.user_id, m.job_id,
           lower((regexp_match(j.application->>'email', '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}'))[1]) as recipient,
           row_number() over (partition by s.user_id order by m.match_score desc, m.created_at desc) rn,
           greatest(s.daily_cap - coalesce(u.n, 0), 0) as room
      from auto_apply_settings s
      join server_match_results m on m.user_id = s.user_id
      join jobs j on j.id = m.job_id
      left join used u on u.user_id = s.user_id
     where s.enabled
       and s.consented_at is not null
       and (s.paused_until is null or s.paused_until < now())
       and m.match_score >= s.min_match_score
       and m.created_at >= now() - interval '48 hours'
       and j.status = 'active'
       and (j.deadline is null or j.deadline >= current_date)
       and j.application->>'email' ~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}'
       and exists (select 1 from onboarding_data o where o.user_id = s.user_id and coalesce(o.cv_name, '') <> '')
       and not exists (select 1 from job_applications a where a.user_id = s.user_id and a.job_id = m.job_id)
  ),
  picked as (select user_id, job_id, recipient from cand where rn <= room)
  select count(*) into v_count from picked;

  if p_dry_run then
    return v_count;
  end if;

  insert into job_applications (user_id, job_id, application_method, application_email, application_status)
  select user_id, job_id, 'auto', recipient, 'pending'
    from (
      select s.user_id, m.job_id,
             lower((regexp_match(j.application->>'email', '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}'))[1]) as recipient,
             row_number() over (partition by s.user_id order by m.match_score desc, m.created_at desc) rn,
             greatest(s.daily_cap - coalesce((select count(*) from job_applications x where x.user_id = s.user_id and x.application_method = 'auto' and x.created_at >= date_trunc('day', now() at time zone 'utc')), 0), 0) as room
        from auto_apply_settings s
        join server_match_results m on m.user_id = s.user_id
        join jobs j on j.id = m.job_id
       where s.enabled and s.consented_at is not null
         and (s.paused_until is null or s.paused_until < now())
         and m.match_score >= s.min_match_score
         and m.created_at >= now() - interval '48 hours'
         and j.status = 'active'
         and (j.deadline is null or j.deadline >= current_date)
         and j.application->>'email' ~* '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}'
         and exists (select 1 from onboarding_data o where o.user_id = s.user_id and coalesce(o.cv_name, '') <> '')
         and not exists (select 1 from job_applications a where a.user_id = s.user_id and a.job_id = m.job_id)
    ) q
   where rn <= room
  on conflict (user_id, job_id) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.enqueue_auto_applications(boolean) from public, anon, authenticated;
grant execute on function public.enqueue_auto_applications(boolean) to service_role;
