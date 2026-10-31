// Per-job tailoring: one Gemini call rewords the CV (summary, title, roles, skills order, bullets)
// AND writes the short cover email. Everything it returns is then filtered through hard guards that
// rebuild the result from the ORIGINAL CV data, so the model can only reword, never add facts.
// (CV guard logic mirrors supabase/functions/customize-cv-for-job.)

import type { CVData } from './cvdata.ts';
import { companyName } from './common.ts';

const txt = (v: unknown, max: number): string => {
  if (typeof v !== 'string') return '';
  return v.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
};

function listToText(v: unknown, maxItems: number): string {
  if (!Array.isArray(v)) return typeof v === 'string' ? v : '';
  return v
    .slice(0, maxItems)
    .map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? Object.values(x).join(' ') : ''))
    .filter(Boolean)
    .map((s) => `- ${s}`)
    .join('\n');
}

export function buildJobText(job: any): string {
  const loc = job.location && typeof job.location === 'object'
    ? [job.location.city, job.location.state, job.location.country].filter(Boolean).join(', ')
    : '';
  const parts = [
    `Title: ${job.title ?? ''}`,
    companyName(job.company) ? `Company: ${companyName(job.company)}` : '',
    loc ? `Location: ${loc}` : '',
    job.description ? `Description:\n${String(job.description).slice(0, 4500)}` : '',
    listToText(job.responsibilities, 12) ? `Responsibilities:\n${listToText(job.responsibilities, 12)}` : '',
    listToText(job.qualifications, 12) ? `Qualifications:\n${listToText(job.qualifications, 12)}` : '',
    listToText(job.skills_required, 20) ? `Skills required:\n${listToText(job.skills_required, 20)}` : '',
  ];
  return parts.filter(Boolean).join('\n\n');
}

const RULES = `You are tailoring a real candidate's CV and writing a short job-application email for ONE specific job.

CV RULES
- Do NOT invent employers, dates, degrees, skills, tools, numbers or achievements. Only use facts already in the CV DATA.
- You MAY reword "summary" (3-4 sentences) and each experience entry's "bullets" (max 4 per role) to emphasise what is relevant to this job, using the job's own terminology where it is genuinely supported by the CV.
- "skills": reorder and select ONLY from the existing skills (max 10), most job-relevant first. Do not add any skill that is not already listed.
- "title" and "roles" may be reworded toward this job, but only using terms genuinely supported by the CV.
- Return "experience" as an array with EXACTLY the same number of entries and the same order as the CV, each as {"bullets": [...]}.

EMAIL RULES
- "paragraphs": 2 short paragraphs (together 70-130 words), NO greeting, NO sign-off, NO subject line.
- Paragraph 1: name the role${'${COMPANY_HINT}'} and give the single strongest, REAL reason this candidate fits (from the CV).
- Paragraph 2: one or two more relevant real strengths, then say they are available to discuss. Do NOT mention an attachment or CV file: that line is added automatically.
- Plain, natural, confident. No clichés like "I am writing to express my keen interest". No placeholders in square brackets. No salary talk. Do not claim a number of years of experience unless it is stated in the CV.

Return ONLY this JSON object, no markdown:
{"cv":{"title":"","summary":"","roles":[""],"skills":[""],"experience":[{"bullets":[""]}]},"email":{"paragraphs":["",""]}}`;

export function buildPrompt(cv: CVData, job: any): string {
  const company = companyName(job.company);
  const rules = RULES.replace('${COMPANY_HINT}', company ? ' and company' : '');
  return `**JOB**\n${buildJobText(job)}\n\n**CV DATA** (the only source of truth about the candidate)\n${JSON.stringify(cv)}\n\n${rules}`;
}


/**
 * Grounding check for free text the model writes (summary, bullets, email). Returns terms that do not
 * appear in the allowed source text: any number, and any capitalised word that is NOT the first word of a
 * sentence (proper nouns, tools, acronyms, employers). Catches "12 years at Google" / "skilled in SAP"
 * when the CV says neither. Rejected text falls back to the user's original wording.
 */
export function ungroundedTerms(text: string, haystack: string): string[] {
  const hay = haystack.toLowerCase();
  const bad = new Set<string>();
  for (const m of text.matchAll(/\d[\d,.]*\d|\d/g)) {
    const n = m[0].replace(/[,.]+$/, '');
    if (!hay.includes(n)) bad.add(n);
  }
  const tokens = [...text.matchAll(/[\p{L}\p{N}&+.#-]+/gu)];
  let sentenceStart = true;
  for (const m of tokens) {
    const w = m[0];
    const core = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (!core) continue;
    const isCap = /^\p{Lu}/u.test(core) && core.length >= 3;
    if (isCap && !sentenceStart && !hay.includes(core.toLowerCase())) bad.add(core);
    sentenceStart = /[.!?]$/.test(w);
  }
  return [...bad];
}

const PLACEHOLDER = /\[[^\]]{1,40}\]|\{\{|\}\}|lorem ipsum|<[^>]+>/i;

export interface TailorResult {
  cv: CVData;
  paragraphs: string[];
  aiTailored: boolean;
  warnings: string[];
}

export function applyTailoring(original: CVData, ai: any, job: any): TailorResult {
  const warnings: string[] = [];
  const result: CVData = JSON.parse(JSON.stringify(original));
  const aiCv = ai?.cv;
  const cvText = JSON.stringify(original);

  if (aiCv && typeof aiCv === 'object') {
    const summary = txt(aiCv.summary, 900);
    const badSummary = summary ? ungroundedTerms(summary, cvText) : [];
    if (summary && !PLACEHOLDER.test(summary) && badSummary.length === 0) result.summary = summary;
    else if (aiCv.summary) warnings.push(`summary rejected${badSummary.length ? ` (not in CV: ${badSummary.slice(0, 5).join(', ')})` : ''}`);

    const title = txt(aiCv.title, 80);
    if (title && !PLACEHOLDER.test(title)) result.personalDetails.title = title;

    if (Array.isArray(aiCv.roles) && aiCv.roles.length && aiCv.roles.every((r: any) => typeof r === 'string')) {
      const roles = aiCv.roles.map((r: string) => txt(r, 80)).filter((r: string) => r && !PLACEHOLDER.test(r)).slice(0, 8);
      if (roles.length) result.roles = roles;
    }

    // Skills: only select/reorder from what already existed — never add.
    const originalSkills = original.skills ?? [];
    if (Array.isArray(aiCv.skills)) {
      const lower = new Set(originalSkills.map((s) => String(s).trim().toLowerCase()));
      const seen = new Set<string>();
      const picked: string[] = [];
      for (const s of aiCv.skills) {
        if (typeof s !== 'string') continue;
        const key = s.trim().toLowerCase();
        if (lower.has(key) && !seen.has(key)) {
          seen.add(key);
          picked.push(originalSkills.find((o) => String(o).trim().toLowerCase() === key) as string);
        }
      }
      result.skills = (picked.length > 0 ? picked : originalSkills).slice(0, 10);
    }

    // Experience: role/company/years always from the original; only bullets may change, and only when
    // the model returned the same number of entries (otherwise it restructured something — keep original).
    if (original.experience?.length && Array.isArray(aiCv.experience)) {
      if (aiCv.experience.length === original.experience.length) {
        result.experience = original.experience.map((orig, i) => {
          const cand = aiCv.experience[i]?.bullets;
          if (Array.isArray(cand) && cand.length > 0 && cand.every((b: any) => typeof b === 'string')) {
            const bullets = cand
              .map((b: string) => txt(b, 320))
              .filter((b: string) => {
                if (!b || PLACEHOLDER.test(b)) return false;
                const bad = ungroundedTerms(b, cvText);
                if (bad.length) warnings.push(`bullet rejected (not in CV: ${bad.slice(0, 4).join(', ')})`);
                return bad.length === 0;
              })
              .slice(0, 4);
            if (bullets.length > 0) return { ...orig, bullets };
          }
          return orig;
        });
      } else {
        warnings.push('experience length mismatch, kept original bullets');
      }
    }
  } else {
    warnings.push('no cv section in AI response');
  }

  let paragraphs: string[] = [];
  const rawParas = ai?.email?.paragraphs;
  if (Array.isArray(rawParas)) {
    paragraphs = rawParas
      .map((p: unknown) => txt(p, 700))
      .filter((p: string) => {
        if (p.length < 20 || PLACEHOLDER.test(p)) return false;
        const bad = ungroundedTerms(p, `${cvText} ${txt(job?.title, 160)} ${companyName(job?.company)}`);
        if (bad.length) warnings.push(`email paragraph rejected (not in CV or job title: ${bad.slice(0, 4).join(', ')})`);
        return bad.length === 0;
      })
      .slice(0, 3);
  }
  const aiOk = !!aiCv && paragraphs.length >= 1;
  if (paragraphs.length === 0) {
    warnings.push('email paragraphs rejected, used fallback');
    paragraphs = fallbackParagraphs(result, job);
  }
  return { cv: result, paragraphs, aiTailored: aiOk, warnings };
}

/** Deterministic email used only when AI is unavailable/rejected: built purely from the user's own data. */
export function fallbackParagraphs(cv: CVData, job: any): string[] {
  const company = companyName(job.company);
  const role = txt(job.title, 120) || 'advertised position';
  const p1 = `I am applying for the ${role} position${company ? ` at ${company}` : ''}.`;
  const firstSentence = (cv.summary || '').split(/(?<=[.!?])\s+/)[0]?.slice(0, 260) ?? '';
  const p2 = `${firstSentence ? firstSentence + ' ' : ''}I would welcome the opportunity to discuss how I can contribute.`;
  return [p1, p2];
}
