// Builds the CV as a .docx (Word) file entirely in code: no PDF/HTML-to-PDF service needed.
// Section order and headings mirror lib/cv-template-pages/cv-docx-export.ts (the in-app Word export).
// Word is used because it is text-based (ATS-readable) and handles any script (e.g. Arabic names) natively.

import {
  AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun,
} from 'npm:docx@9.5.0';
import type { CVData } from './cvdata.ts';

export async function buildCvDocxBase64(data: CVData): Promise<string> {
  const children: Paragraph[] = [];
  const grey = (text: string) => new TextRun({ text, italics: true, color: '666666' });
  const heading = (text: string) =>
    new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } });
  const bullet = (text: string) => new Paragraph({ text: `•  ${text}`, spacing: { after: 50 } });
  const para = (text: string, after = 200) => new Paragraph({ text, spacing: { after } });

  const pd = data.personalDetails;
  children.push(
    new Paragraph({ text: pd.name, heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacing: { after: 100 } }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [new TextRun({ text: [pd.title, pd.email, pd.phone, pd.location].filter(Boolean).join('  |  '), size: 20, color: '555555' })],
    }),
  );
  const links = [pd.linkedin, pd.github, pd.portfolio].filter(Boolean) as string[];
  if (links.length) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: links.join('  |  '), size: 18, color: '2563EB' })],
    }));
  }

  if (data.summary) children.push(heading('PROFESSIONAL SUMMARY'), para(data.summary));

  if (data.roles?.length) {
    children.push(heading('PROFESSIONAL ROLES'));
    for (const r of data.roles) children.push(bullet(r));
  }

  if (data.experience?.length) {
    children.push(heading('WORK EXPERIENCE'));
    for (const exp of data.experience) {
      children.push(new Paragraph({
        spacing: { before: 150, after: 50 },
        children: [
          new TextRun({ text: [exp.role, exp.company].filter(Boolean).join(' — '), bold: true }),
          grey(`   ${exp.years ?? ''}`),
        ],
      }));
      for (const b of exp.bullets || []) children.push(bullet(b));
    }
  }

  if (data.education?.length) {
    children.push(heading('EDUCATION'));
    for (const edu of data.education) {
      children.push(new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: [edu.degree, edu.institution].filter(Boolean).join(', '), bold: true }), grey(`   ${edu.years ?? ''}`)],
      }));
    }
  }

  if (data.projects?.length) {
    children.push(heading('PROJECTS'));
    for (const p of data.projects) {
      children.push(new Paragraph({ spacing: { before: 100, after: 30 }, children: [new TextRun({ text: p.title, bold: true })] }));
      if (p.description) children.push(para(p.description, 100));
    }
  }

  if (data.accomplishments?.length) {
    children.push(heading('KEY ACCOMPLISHMENTS'));
    for (const a of data.accomplishments) children.push(bullet(a));
  }

  if (data.awards?.length) {
    children.push(heading('AWARDS'));
    for (const a of data.awards) {
      const extra = [a.issuer, a.year].filter(Boolean).join(', ');
      children.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: a.title, bold: true }), ...(extra ? [grey(`   ${extra}`)] : [])] }));
    }
  }

  if (data.certifications?.length) {
    children.push(heading('CERTIFICATIONS'), para(
      data.certifications.map((c) => [c.name, c.issuer, c.year].filter(Boolean).join(', ')).join('  |  '),
    ));
  }

  if (data.skills?.length) children.push(heading('SKILLS'), para(data.skills.join(', ')));
  if (data.languages?.length) children.push(heading('LANGUAGES'), para(data.languages.join(', ')));
  if (data.interests?.length) children.push(heading('INTERESTS'), para(data.interests.join(', ')));

  if (data.publications?.length) {
    children.push(heading('PUBLICATIONS'));
    for (const p of data.publications) {
      const extra = [p.journal, p.year].filter(Boolean).join(', ');
      children.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: p.title, bold: true }), ...(extra ? [grey(`   ${extra}`)] : [])] }));
    }
  }

  if (data.volunteerWork?.length) {
    children.push(heading('VOLUNTEER WORK'));
    for (const v of data.volunteerWork) {
      children.push(new Paragraph({
        spacing: { before: 100, after: 30 },
        children: [new TextRun({ text: [v.organization, v.role].filter(Boolean).join(' — '), bold: true }), ...(v.duration ? [grey(`   ${v.duration}`)] : [])],
      }));
      if (v.description) children.push(para(v.description, 100));
    }
  }

  for (const s of data.additionalSections ?? []) {
    children.push(heading(String(s.sectionName || 'Additional').toUpperCase()), para(s.content));
  }

  if (data.references?.length) {
    children.push(heading('REFERENCES'));
    for (const r of data.references) {
      children.push(
        new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: [r.name, r.title, r.company].filter(Boolean).join(', '), bold: true })] }),
        para([r.phone, r.email].filter(Boolean).join('  |  '), 100),
      );
    }
  }

  children.push(new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' } }, spacing: { before: 300 } }));

  const doc = new Document({
    creator: pd.name || 'JobMeter',
    title: `${pd.name} - CV`,
    sections: [{ children }],
  });
  return await Packer.toBase64String(doc);
}
