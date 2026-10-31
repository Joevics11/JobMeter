// Compact Gemini JSON caller (same model list + key rotation as supabase/functions/_shared/gemini.ts).
const MODELS = ['gemini-3.1-flash-lite', 'gemini-3-flash-preview'];
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

interface Opts { temperature?: number; maxTokens?: number; timeoutMs?: number }

export async function callGeminiJSON<T = any>(prompt: string, apiKey: string, opts: Opts = {}): Promise<T> {
  const { temperature = 0.4, maxTokens = 3500, timeoutMs = 45000 } = opts;
  const keys = [apiKey, Deno.env.get('GEMINI_API_KEY_2'), Deno.env.get('GEMINI_API_KEY_3')].filter((k): k is string => !!k);
  let lastError: Error | null = null;
  for (const model of MODELS) {
    for (const key of keys) {
      try {
        const res = await fetch(`${API}/${model}:generateContent?key=${key}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature, maxOutputTokens: maxTokens, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          lastError = new Error(`Gemini ${model} ${res.status}`);
          if (res.status === 404 || res.status === 429 || res.status >= 500) continue;
          throw lastError;
        }
        const data = await res.json();
        const text: string = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const m = text.match(/\{[\s\S]*\}/);
        if (!m) { lastError = new Error(`No JSON from ${model}`); continue; }
        return JSON.parse(m[0]);
      } catch (e) {
        lastError = e as Error;
      }
    }
  }
  throw lastError || new Error('All Gemini models failed');
}
