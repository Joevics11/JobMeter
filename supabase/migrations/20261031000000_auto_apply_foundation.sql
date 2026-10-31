-- Auto apply foundation (already applied to the live project via the Supabase MCP on 2026-10-31).
-- Kept here so the repo matches the database. Safe to re-run: guarded with IF NOT EXISTS / DROP IF EXISTS where possible.

alter table public.job_applications drop constraint if exists job_applications_status_check;
alter table public.job_applications add constraint job_applications_status_check
  check (application_status = any (array['pending','processing','sent','failed','retrying']));

alter table public.job_applications drop constraint if exists job_applications_method_check;
alter table public.job_applications add constraint job_applications_method_check
  check (application_method = any (array['auto','manual','one_click','assisted']));

alter table public.job_applications
  add column if not exists reply_to text,
  add column if not exists subject text,
  add column if not exists body_text text,
  add column if not exists body_html text,
  add column if not exists tailored_cv jsonb,
  add column if not exists cv_file_path text,
  add column if not exists cv_file_name text,
  add column if not exists generation_meta jsonb not null default '{}'::jsonb,
  add column if not exists prepared_at timestamptz,
  add column if not exists provider text,
  add column if not exists provider_message_id text,
  add column if not exists delivery_status text,
  add column if not exists delivery_updated_at timestamptz;

create index if not exists idx_job_applications_provider_msg
  on public.job_applications (provider_message_id) where provider_message_id is not null;

drop policy if exists "Users can insert own applications" on public.job_applications;

create table if not exists public.auto_apply_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  min_match_score integer not null default 70 check (min_match_score between 50 and 100),
  daily_cap integer not null default 5 check (daily_cap between 1 and 25),
  paused_until timestamptz,
  design_id text not null default 'template-1',
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.auto_apply_settings enable row level security;
drop policy if exists "Users view own auto apply settings" on public.auto_apply_settings;
create policy "Users view own auto apply settings" on public.auto_apply_settings for select using (auth.uid() = user_id);
drop policy if exists "Users insert own auto apply settings" on public.auto_apply_settings;
create policy "Users insert own auto apply settings" on public.auto_apply_settings for insert with check (auth.uid() = user_id);
drop policy if exists "Users update own auto apply settings" on public.auto_apply_settings;
create policy "Users update own auto apply settings" on public.auto_apply_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop trigger if exists auto_apply_settings_updated_at on public.auto_apply_settings;
create trigger auto_apply_settings_updated_at before update on public.auto_apply_settings
  for each row execute function public.update_updated_at_column();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-documents', 'application-documents', false, 5242880,
        array['application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

drop policy if exists "Owners read own application documents" on storage.objects;
create policy "Owners read own application documents" on storage.objects
  for select using (bucket_id = 'application-documents' and (storage.foldername(name))[1] = auth.uid()::text);
