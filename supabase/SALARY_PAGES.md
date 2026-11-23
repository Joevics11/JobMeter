# Adding a salary page

A page at `/salary/<role>/<country>` goes live only when its `salary_pages` row is
`status = 'published'` AND `content` has at least 500 words (MIN_WORDS in
`lib/salaryPages.ts`). No row, a draft, or thin content = 404, not in the sitemap.
New rows appear within about an hour, no redeploy.

1. Run `supabase/migrations/20261123000000_create_salary_pages.sql` once.
2. Insert a row in the Supabase table editor (or SQL):

```sql
insert into salary_pages (role_slug, country_slug, status, meta_title, meta_description, h1_title, content, faqs, sources)
values (
  'software-engineer', 'uae', 'draft',
  'Software Engineer Salary in the UAE (2026)',
  'What software engineers earn in the UAE ...',
  'Software Engineer Salary in the UAE',
  E'## ...your researched article in markdown...',
  '[{"question":"...","answer":"..."}]',
  '[{"title":"Source name","url":"https://..."}]'
);
```
3. Set `status` to `published` when ready. `published_at` is filled automatically.

Slugs: role = lowercase hyphenated role name from `ALL_ROLES` (e.g. `fpa-manager`,
`mobile-app-developer-ios-android`); country = `uae`, `saudi-arabia`, `qatar`, `kuwait`,
`bahrain`, `oman`. See `lib/salarySlugs.ts`; new countries are one entry in `SALARY_COUNTRIES`.
The researched range table from `salaryData.ts` is appended automatically when the role exists there.
