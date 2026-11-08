-- Volunteer / Trainee listings: non-paid, in-app-only listings posted through
-- /submit. They live in the same tables as normal jobs so applications,
-- screening, the recruiter dashboard and the worker feed all keep working.
-- Mirrored on user_submitted_jobs and jobs (same column names) so the
-- pipeline that copies a submission over to jobs by column name carries
-- these across, like apply_in_app / application_questions.
ALTER TABLE user_submitted_jobs ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'job';
ALTER TABLE jobs                ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'job';

ALTER TABLE user_submitted_jobs ADD COLUMN IF NOT EXISTS stipend_type text;        -- none | allowance
ALTER TABLE jobs                ADD COLUMN IF NOT EXISTS stipend_type text;
ALTER TABLE user_submitted_jobs ADD COLUMN IF NOT EXISTS duration_text text;       -- e.g. "3 months"
ALTER TABLE jobs                ADD COLUMN IF NOT EXISTS duration_text text;
ALTER TABLE user_submitted_jobs ADD COLUMN IF NOT EXISTS offers_certificate boolean NOT NULL DEFAULT false;
ALTER TABLE jobs                ADD COLUMN IF NOT EXISTS offers_certificate boolean NOT NULL DEFAULT false;

DO $$ BEGIN
  ALTER TABLE jobs ADD CONSTRAINT jobs_listing_type_check CHECK (listing_type IN ('job','volunteer','trainee'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE user_submitted_jobs ADD CONSTRAINT user_submitted_jobs_listing_type_check CHECK (listing_type IN ('job','volunteer','trainee'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Only the (few) non-job rows are indexed.
CREATE INDEX IF NOT EXISTS jobs_listing_type_idx ON jobs (listing_type, posted_date DESC) WHERE listing_type <> 'job';
