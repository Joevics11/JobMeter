-- The app only ever READS these tables from the browser; all writes go through the
-- server (service role). Remove the browser write policies so nobody can use the public
-- anon key to insert or rewrite submissions, extend their own subscription, or edit
-- payment records. (Applied to the live database on 2026-11-19.)
DROP POLICY IF EXISTS "Anyone can insert submissions" ON public.user_submitted_jobs;
DROP POLICY IF EXISTS "Anyone can update submissions" ON public.user_submitted_jobs;
DROP POLICY IF EXISTS "Users can update own subscriptions" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can insert own transactions" ON public.payment_transactions;
DROP POLICY IF EXISTS "Users can update own transactions" ON public.payment_transactions;
