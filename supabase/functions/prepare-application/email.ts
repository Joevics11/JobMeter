// Renders the application email (text + HTML) and the mailto: link for the "open my email app" option.
import type { CVData } from './cvdata.ts';
import { companyName } from './common.ts';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** One-line header-safe string (no CR/LF) */
export function oneLine(s: string, max = 200): string {
  return (s || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function buildSubject(jobTitle: string, name: string): string {
  const t = oneLine(jobTitle, 90) || 'Position';
  const n = oneLine(name, 60);
  return n ? `Application for ${t} – ${n}` : `Application for ${t}`;
}

export function buildGreeting(company: string): string {
  const c = oneLine(company, 80);
  return c ? `Dear ${c} Hiring Team,` : 'Dear Hiring Manager,';
}

export function buildSignatureLines(cv: CVData): string[] {
  const pd = cv.personalDetails;
  return [pd.name, pd.phone, pd.email, pd.linkedin].map((x) => oneLine(x || '', 120)).filter(Boolean);
}

export function buildBodyText(cv: CVData, job: any, paragraphs: string[]): string {
  return [
    buildGreeting(companyName(job.company)),
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    'Please find my CV attached.',
    '',
    'Kind regards,',
    ...buildSignatureLines(cv),
  ].join('\n');
}

export function buildBodyHtml(cv: CVData, job: any, paragraphs: string[]): string {
  const p = (t: string) => `<p style="margin:0 0 14px 0">${esc(t)}</p>`;
  const sig = buildSignatureLines(cv).map((l) => esc(l)).join('<br>');
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222">` +
    p(buildGreeting(companyName(job.company))) +
    paragraphs.map(p).join('') +
    p('Please find my CV attached.') +
    `<p style="margin:0">Kind regards,<br>${sig}</p></div>`;
}

/** Added only when JobMeter sends on the applicant's behalf (not in the mailto version). */
export function sendFooterText(name: string): string {
  return `\n\n--\nSent on behalf of ${oneLine(name, 60)} via JobMeter. Replies go directly to the applicant.`;
}
export function sendFooterHtml(name: string): string {
  return `<p style="margin:18px 0 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#888">` +
    `Sent on behalf of ${esc(oneLine(name, 60))} via JobMeter. Replies go directly to the applicant.</p>`;
}

/** mailto: links break in some mail apps past ~2000 chars, so the body is capped. */
export function buildMailto(recipient: string, subject: string, bodyText: string): string {
  let body = bodyText;
  const enc = (b: string) => `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(b)}`;
  let url = enc(body);
  while (url.length > 1900 && body.length > 200) {
    body = body.slice(0, Math.floor(body.length * 0.85));
    url = enc(body);
  }
  return url;
}
