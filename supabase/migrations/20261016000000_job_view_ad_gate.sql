-- Already applied to the Jobmeter project on 2026-10-16 (kept here for the record).
-- Per-job hourly view buckets used to switch AdSense off for an individual job page that gets too much traffic.
-- Limits: UPDATE public.job_ad_limits SET hourly_limit = ..., daily_limit = ... WHERE id = 1;
create table if not exists public.job_view_hourly (
  job_slug text not null, hour_start timestamptz not null, views integer not null default 0,
  primary key (job_slug, hour_start));
alter table public.job_view_hourly enable row level security;
create table if not exists public.job_ad_limits (
  id integer primary key default 1 check (id = 1),
  hourly_limit integer not null default 200, daily_limit integer not null default 1000);
alter table public.job_ad_limits enable row level security;
insert into public.job_ad_limits (id, hourly_limit, daily_limit) values (1, 200, 1000) on conflict (id) do nothing;
-- track_job_view(p_job_slug text, p_count_view boolean default true) returns jsonb
--   { ads_allowed, hour_views, day_views }  (hour = UTC clock hour, day = UTC day; unknown slug -> ads_allowed=false)
-- Nightly cron 'job-view-hourly-cleanup' deletes rows older than 3 days.
-- (Full function body is in the database: select pg_get_functiondef('public.track_job_view(text,boolean)'::regprocedure);)
