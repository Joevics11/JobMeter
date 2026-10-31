// CVData shape + mapping from onboarding_data rows.
// Ported 1:1 from lib/cv-template-pages/cv-data-types.ts and onboarding-fetch.ts (mapOnboardingToCVData),
// so server-side generation uses exactly the same structure as the CV template pages.

export interface CVData {
  personalDetails: {
    name: string; title: string; email: string; phone: string;
    linkedin?: string; github?: string; portfolio?: string; location: string;
  };
  summary: string;
  roles?: string[];
  experience?: Array<{ role: string; company: string; years: string; bullets: string[] }>;
  education?: Array<{ degree: string; institution: string; years: string }>;
  skills: string[];
  projects?: Array<{ title: string; description: string }>;
  accomplishments?: string[];
  awards?: Array<{ title: string; issuer?: string; year?: string }>;
  certifications?: Array<{ name: string; issuer?: string; year?: string }>;
  languages?: string[];
  interests?: string[];
  publications?: Array<{ title: string; journal?: string; year?: string }>;
  volunteerWork?: Array<{ organization: string; role?: string; duration?: string; description?: string }>;
  additionalSections?: Array<{ sectionName: string; content: string }>;
  references?: Array<{ name: string; title?: string; company?: string; phone?: string; email?: string }>;
}

function splitIntoBullets(description: string | undefined): string[] {
  if (!description) return [];
  return description
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 5);
}

const arr = (v: unknown) => (Array.isArray(v) ? v : undefined);

export function mapOnboardingToCVData(row: any): CVData {
  return {
    personalDetails: {
      name: row.cv_name || '',
      title: row.cv_roles?.[0] || row.target_roles?.[0] || '',
      email: row.cv_email || '',
      phone: row.cv_phone || '',
      location: row.cv_location || '',
      linkedin: row.cv_linkedin || undefined,
      github: row.cv_github || undefined,
      portfolio: row.cv_portfolio || undefined,
    },
    summary: row.cv_summary || '',
    roles: arr(row.cv_roles),
    skills: arr(row.cv_skills) ?? [],
    experience: arr(row.cv_work_experience)
      ? row.cv_work_experience.map((exp: any) => ({
          role: exp.title || exp.role || '',
          company: exp.company || '',
          years: exp.duration || exp.years || '',
          bullets: Array.isArray(exp.bullets) ? exp.bullets : splitIntoBullets(exp.description),
        }))
      : [],
    education: arr(row.cv_education)
      ? row.cv_education.map((edu: any) => ({
          degree: edu.degree || '',
          institution: edu.institution || '',
          years: edu.year || edu.years || '',
        }))
      : [],
    projects: arr(row.cv_projects)
      ? row.cv_projects.map((p: any) =>
          typeof p === 'string' ? { title: p, description: '' } : { title: p.title || '', description: p.description || '' })
      : undefined,
    accomplishments: arr(row.cv_accomplishments),
    awards: arr(row.cv_awards)
      ? row.cv_awards.map((a: any) => (typeof a === 'string' ? { title: a } : { title: a.title || '', issuer: a.issuer, year: a.year }))
      : undefined,
    certifications: arr(row.cv_certifications)
      ? row.cv_certifications.map((c: any) =>
          typeof c === 'string' ? { name: c } : { name: c.name || '', issuer: c.issuer, year: c.year })
      : [],
    languages: arr(row.cv_languages) ?? [],
    interests: arr(row.cv_interests),
    publications: arr(row.cv_publications)
      ? row.cv_publications.map((p: any) =>
          typeof p === 'string' ? { title: p } : { title: p.title || '', journal: p.venue || p.journal, year: p.year })
      : undefined,
    volunteerWork: arr(row.cv_volunteer_work)
      ? row.cv_volunteer_work.map((v: any) => ({
          organization: v.organization || '', role: v.role, duration: v.period || v.duration, description: v.description,
        }))
      : undefined,
    additionalSections: arr(row.cv_additional_sections)
      ? row.cv_additional_sections.map((s: any) =>
          typeof s === 'string' ? { sectionName: 'Additional', content: s } : { sectionName: s.sectionName || 'Additional', content: s.content || '' })
      : undefined,
  };
}
