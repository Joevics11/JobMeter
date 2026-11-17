# Locking down the `submit-job` edge function

The `submit-job` edge function isn't in this repo, and it is called with the public
anon key, so anyone can call it directly and skip `/api/jobs/submit` (the job-limit
check, login check and rate limit all live in that proxy).

The database trigger in `20261117000000_harden_billing_and_job_limits.sql` still
enforces the job limit on every insert, but the function should also refuse direct calls:

1. Add the same random value as an env var in **Vercel** and in the **Supabase edge
   function secrets**:  `SUBMIT_JOB_PROXY_SECRET=<long random string>`
2. At the top of the edge function's handler (after the CORS preflight), add:

```ts
if (req.headers.get('x-proxy-secret') !== Deno.env.get('SUBMIT_JOB_PROXY_SECRET')) {
  return new Response(JSON.stringify({ error: 'Forbidden' }), {
    status: 403,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
```

Deploy the function and set the Vercel variable together — once the function checks for
the secret, anything without it (including old proxy builds) is rejected.
