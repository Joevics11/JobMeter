-- Hand-written salary articles for /salary/[role]/[country].
-- A page exists on the site only when a row here is status = 'published'
-- AND its content passes the word-count gate in lib/salaryPages.ts.
-- No row = 404, not in the sitemap, not indexable.

create table if not exists public.salary_pages (
  id uuid primary key default gen_random_uuid(),
  role_slug text not null,          -- e.g. software-engineer (must match lib/salarySlugs.ts)
  country_slug text not null,       -- e.g. uae
  status text not null default 'draft' check (status in ('draft', 'published')),

  meta_title text not null,
  meta_description text not null,
  h1_title text not null,
  excerpt text,
  content text not null,            -- markdown, your own research
  faqs jsonb not null default '[]', -- [{ "question": "...", "answer": "..." }]
  sources jsonb not null default '[]', -- [{ "title": "...", "url": "..." }] shown on the page
  author_name text not null default 'JobMeter Team',

  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (role_slug, country_slug)
);

create index if not exists salary_pages_status_idx on public.salary_pages (status);

alter table public.salary_pages enable row level security;

-- Public site (publishable key) can read published rows only.
drop policy if exists "Public can read published salary pages" on public.salary_pages;
create policy "Public can read published salary pages"
  on public.salary_pages for select
  using (status = 'published');

create or replace function public.salary_pages_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end $$;

drop trigger if exists salary_pages_touch on public.salary_pages;
create trigger salary_pages_touch
  before insert or update on public.salary_pages
  for each row execute function public.salary_pages_touch();
