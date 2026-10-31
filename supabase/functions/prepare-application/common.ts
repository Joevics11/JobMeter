// Helpers shared by prepare-application and send-application (copied into both function folders).

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export interface Caller {
  service: boolean;
  userId: string | null;
}

/**
 * Who is calling? Either the service role (our own queue processor / cron, which may act for any user)
 * or a signed-in user (who can only act for themselves). The user id is never taken from the request body
 * for user callers.
 */
export async function resolveCaller(
  req: Request,
  supabaseUrl: string,
  anonKey: string,
  serviceKey: string,
): Promise<Caller | null> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  if (serviceKey && token === serviceKey) return { service: true, userId: null };
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user?.id ? { service: false, userId: user.id } : null;
  } catch {
    return null;
  }
}

const EMAIL_FIND = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const EMAIL_STRICT = /^[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i;

export function isValidEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL_STRICT.test(value);
}

/**
 * Job posts store the apply address in messy forms: "mailto:hr@x.com", "mailto:hr@x.com?subject=..",
 * "hr@x.com / jobs@x.com". We always send to exactly ONE address: the first valid one found.
 */
export function parseRecipient(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/^\s*mailto:/i, '').split('?')[0];
  const m = cleaned.match(EMAIL_FIND);
  if (!m) return null;
  const email = m[0].toLowerCase();
  return isValidEmail(email) ? email : null;
}

export function companyName(company: unknown): string {
  if (!company) return '';
  if (typeof company === 'string') return company.trim();
  if (typeof company === 'object') {
    const n = (company as any).name;
    return typeof n === 'string' ? n.trim() : '';
  }
  return '';
}

/** Display names go inside an email header: strip anything that could break out of it. */
export function safeDisplayName(name: string): string {
  return (name || '').replace(/[\r\n"<>,;:\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
