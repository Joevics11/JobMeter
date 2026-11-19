-- 'job' (default) or 'volunteer' (volunteer & trainee listings: non-paid, in-app).
-- Mirrored on user_submitted_jobs and jobs, like apply_in_app.
ALTER TABLE user_submitted_jobs ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'job';
ALTER TABLE jobs                ADD COLUMN IF NOT EXISTS listing_type text NOT NULL DEFAULT 'job';
ALTER TABLE jobs                DROP CONSTRAINT IF EXISTS jobs_listing_type_check;
ALTER TABLE jobs                ADD CONSTRAINT jobs_listing_type_check CHECK (listing_type IN ('job','volunteer'));
ALTER TABLE user_submitted_jobs DROP CONSTRAINT IF EXISTS user_submitted_jobs_listing_type_check;
ALTER TABLE user_submitted_jobs ADD CONSTRAINT user_submitted_jobs_listing_type_check CHECK (listing_type IN ('job','volunteer'));
CREATE INDEX IF NOT EXISTS jobs_listing_type_idx ON jobs (listing_type, posted_date DESC) WHERE listing_type <> 'job';
