import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Returns the user id that owns the Supabase access token in the request's
// Authorization header, or null. The id comes from the verified token — never
// from a userId the client puts in the body or query string, which anyone can
// fake.
export async function getAuthedUserId(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const { data, error } = await createClient(supabaseUrl, supabaseAnonKey).auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user.id;
}

// Same as above, but also requires profiles.role === 'admin'.
export async function getAuthedAdminId(req: Request): Promise<string | null> {
  const userId = await getAuthedUserId(req);
  if (!userId) return null;
  const { data } = await createClient(supabaseUrl, supabaseServiceKey)
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  return data?.role === 'admin' ? userId : null;
}
