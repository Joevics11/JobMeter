import { supabase } from '@/lib/supabase';

// fetch() that sends the signed-in user's access token, which our API routes verify
// on the server. Use it for any /api call that acts on the current user's data.
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
  return fetch(input, { ...init, headers });
}
