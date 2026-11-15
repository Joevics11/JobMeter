// lib/cv-template-pages/cv-designs-extra.ts
// Theme-driven CV designs (template-13 and up). Each design is a `Theme`
// (layout + colors + fonts + heading style) fed through one layout engine,
// so adding another design is a ~10-line entry in EXTRA_CV_THEMES plus a
// row in cv-designs-extra-meta.ts.
//
// Conventions kept from cv-renderer.ts:
//  - strict single A4 page (210mm x 297mm, overflow hidden)
//  - literal `font-size: Npx` / `margin-bottom: Npx` declarations, because
//    applyTextScale() post-processes those with regexes
//  - unlike the older templates, ALL user text is HTML-escaped here

import type { CVData } from './cv-data-types';

type Layout = 'single' | 'sidebar-left' | 'sidebar-right' | 'banner' | 'twocol' | 'timeline' | 'centered';
type HeadingStyle = 'underline' | 'bar' | 'caps-rule' | 'box' | 'plain' | 'dot' | 'pill';

interface Theme {
  layout: Layout;
  font: string;
  headingFont?: string;
  accent: string; // 6-digit hex (alpha is appended for tints)
  text: string;
  muted: string;
  heading: HeadingStyle;
  panelBg?: string; // sidebar / banner background
  panelText?: string; // text colour on the panel
  panelAccent?: string; // job-title colour on the panel (defaults to accent; needed when accent == panelBg)
  nameInPanel?: boolean; // sidebar layouts: put the name block in the sidebar
  bodyCols?: 1 | 2; // banner layout body columns
  headerAlign?: 'left' | 'center';
  nameCase?: 'upper' | 'none';
}

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Arial, sans-serif";
const MONO = "'Courier New', Courier, monospace";

export const EXTRA_CV_THEMES: Record<string, Theme> = {
  'template-13': { layout: 'sidebar-left', font: SANS, accent: '#38bdf8', text: '#1f2937', muted: '#6b7280', heading: 'underline', panelBg: '#1f2937', panelText: '#e5e7eb', nameInPanel: true },
  'template-14': { layout: 'sidebar-left', font: SANS, accent: '#059669', text: '#1f2937', muted: '#6b7280', heading: 'bar', panelBg: '#ecfdf5', panelText: '#064e3b' },
  'template-15': { layout: 'sidebar-right', font: SANS, accent: '#4f46e5', text: '#1f2937', muted: '#6b7280', heading: 'underline', panelBg: '#f1f5f9', panelText: '#1e293b' },
  'template-16': { layout: 'banner', font: SANS, accent: '#f59e0b', text: '#1f2937', muted: '#6b7280', heading: 'underline', panelBg: '#0f172a', panelText: '#f8fafc', bodyCols: 2 },
  'template-17': { layout: 'banner', font: SANS, accent: '#e11d48', text: '#1f2937', muted: '#6b7280', heading: 'bar', panelBg: '#e11d48', panelText: '#ffffff', panelAccent: '#ffe4e6', bodyCols: 1 },
  'template-18': { layout: 'centered', font: SERIF, accent: '#111827', text: '#1f2937', muted: '#555555', heading: 'caps-rule', headerAlign: 'center' },
  'template-19': { layout: 'single', font: SERIF, accent: '#7c1d1d', text: '#222222', muted: '#666666', heading: 'underline', headerAlign: 'left' },
  'template-20': { layout: 'timeline', font: SANS, accent: '#2563eb', text: '#1f2937', muted: '#6b7280', heading: 'underline' },
  'template-21': { layout: 'timeline', font: SANS, accent: '#0d9488', text: '#1f2937', muted: '#6b7280', heading: 'pill' },
  'template-22': { layout: 'single', font: MONO, accent: '#166534', text: '#1a1a1a', muted: '#555555', heading: 'plain', headerAlign: 'left' },
  'template-23': { layout: 'sidebar-left', font: SANS, headingFont: SERIF, accent: '#d4af37', text: '#1f2937', muted: '#6b7280', heading: 'underline', panelBg: '#111827', panelText: '#f3f4f6', nameInPanel: true },
  'template-24': { layout: 'twocol', font: SANS, accent: '#7c3aed', text: '#1f2937', muted: '#6b7280', heading: 'bar' },
  'template-25': { layout: 'single', font: SANS, accent: '#64748b', text: '#334155', muted: '#94a3b8', heading: 'plain', headerAlign: 'left' },
  'template-26': { layout: 'banner', font: SANS, accent: '#dc2626', text: '#1f2937', muted: '#6b7280', heading: 'box', panelBg: '#dc2626', panelText: '#ffffff', panelAccent: '#fecaca', bodyCols: 2 },
  'template-27': { layout: 'sidebar-left', font: SANS, accent: '#ea580c', text: '#1f2937', muted: '#78716c', heading: 'dot', panelBg: '#fff7ed', panelText: '#7c2d12' },
  'template-28': { layout: 'twocol', font: SANS, accent: '#374151', text: '#1f2937', muted: '#6b7280', heading: 'underline' },
  'template-29': { layout: 'banner', font: SANS, accent: '#15803d', text: '#1f2937', muted: '#6b7280', heading: 'dot', panelBg: '#14532d', panelText: '#f0fdf4', panelAccent: '#86efac', bodyCols: 1 },
  'template-30': { layout: 'centered', font: SANS, accent: '#be185d', text: '#1f2937', muted: '#6b7280', heading: 'dot', headerAlign: 'center' },
  'template-31': { layout: 'sidebar-right', font: SANS, accent: '#93c5fd', text: '#1f2937', muted: '#6b7280', heading: 'bar', panelBg: '#1e3a8a', panelText: '#eff6ff', nameInPanel: false },
  'template-32': { layout: 'timeline', font: SANS, accent: '#f97316', text: '#1f2937', muted: '#78716c', heading: 'bar' },
};

// ── helpers ────────────────────────────────────────────────────────────────

function esc(text: string | undefined | null): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sec(title: string, inner: string, extraClass = ''): string {
  if (!inner.trim()) return '';
  return `<section class="sec ${extraClass}"><h2 class="h">${esc(title)}</h2>${inner}</section>`;
}

function dash(parts: Array<string | undefined>): string {
  return parts.filter(Boolean).map(esc).join(' · ');
}

// ── section blocks (no headings) ───────────────────────────────────────────

const blocks = {
  summary: (d: CVData) => (d.summary ? `<p class="p">${esc(d.summary)}</p>` : ''),

  experience: (d: CVData) =>
    (d.experience || [])
      .map(
        (x) => `<div class="entry">
  <div class="row"><span class="role">${esc(x.role)}</span><span class="yrs">${esc(x.years)}</span></div>
  <div class="co">${esc(x.company)}</div>
  ${x.bullets?.length ? `<ul class="bl">${x.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
</div>`
      )
      .join(''),

  education: (d: CVData) =>
    (d.education || [])
      .map(
        (x) => `<div class="entry">
  <div class="row"><span class="role">${esc(x.degree)}</span><span class="yrs">${esc(x.years)}</span></div>
  <div class="co">${esc(x.institution)}</div>
</div>`
      )
      .join(''),

  skillsChips: (d: CVData) =>
    d.skills?.length ? `<div class="chips">${d.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>` : '',

  skillsList: (d: CVData) =>
    d.skills?.length ? `<ul class="plain">${d.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : '',

  projects: (d: CVData) =>
    (d.projects || [])
      .map((x) => `<div class="entry"><div class="role">${esc(x.title)}</div><p class="p">${esc(x.description)}</p></div>`)
      .join(''),

  accomplishments: (d: CVData) =>
    d.accomplishments?.length ? `<ul class="bl">${d.accomplishments.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '',

  awards: (d: CVData) =>
    (d.awards || [])
      .map((x) => `<div class="entry sm"><div class="role">${esc(x.title)}</div><div class="co">${dash([x.issuer, x.year])}</div></div>`)
      .join(''),

  certifications: (d: CVData) =>
    (d.certifications || [])
      .map((x) => `<div class="entry sm"><div class="role">${esc(x.name)}</div><div class="co">${dash([x.issuer, x.year])}</div></div>`)
      .join(''),

  languages: (d: CVData) =>
    d.languages?.length ? `<ul class="plain">${d.languages.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '',

  interests: (d: CVData) => (d.interests?.length ? `<p class="p">${d.interests.map(esc).join(' · ')}</p>` : ''),

  publications: (d: CVData) =>
    (d.publications || [])
      .map((x) => `<div class="entry sm"><div class="role">${esc(x.title)}</div><div class="co">${dash([x.journal, x.year])}</div></div>`)
      .join(''),

  volunteer: (d: CVData) =>
    (d.volunteerWork || [])
      .map(
        (x) => `<div class="entry"><div class="row"><span class="role">${esc(x.organization)}</span><span class="yrs">${esc(x.duration)}</span></div>
  ${x.role ? `<div class="co">${esc(x.role)}</div>` : ''}${x.description ? `<p class="p">${esc(x.description)}</p>` : ''}</div>`
      )
      .join(''),

  references: (d: CVData) =>
    (d.references || [])
      .map(
        (x) => `<div class="entry sm"><div class="role">${esc(x.name)}</div><div class="co">${dash([x.title, x.company])}</div><div class="co">${dash([x.phone, x.email])}</div></div>`
      )
      .join(''),
};

function additional(d: CVData): string {
  return (d.additionalSections || [])
    .map((s) => sec(s.sectionName, `<p class="p">${esc(s.content)}</p>`))
    .join('');
}

/** Sections that live in the main column. `timeline` styles experience entries. */
function mainSections(d: CVData, timeline = false): string {
  return [
    sec('Professional Summary', blocks.summary(d)),
    sec('Experience', blocks.experience(d), timeline ? 'tl' : ''),
    sec('Education', blocks.education(d)),
    sec('Projects', blocks.projects(d)),
    sec('Accomplishments', blocks.accomplishments(d)),
    sec('Volunteer Work', blocks.volunteer(d)),
    sec('Publications', blocks.publications(d)),
    additional(d),
  ].join('');
}

/** Sections that live in a side column / sidebar (chips vs list per `list`). */
function sideSections(d: CVData, list: boolean): string {
  return [
    sec('Skills', list ? blocks.skillsList(d) : blocks.skillsChips(d)),
    sec('Languages', blocks.languages(d)),
    sec('Certifications', blocks.certifications(d)),
    sec('Awards', blocks.awards(d)),
    sec('Interests', blocks.interests(d)),
    sec('References', blocks.references(d)),
  ].join('');
}

/**
 * Single-column layouts: skills across the full width, then the short
 * secondary sections side by side in two columns so a fully populated CV
 * still fits on one page.
 */
function lowerSections(d: CVData): string {
  const small = [
    sec('Languages', blocks.languages(d)),
    sec('Certifications', blocks.certifications(d)),
    sec('Awards', blocks.awards(d)),
    sec('Interests', blocks.interests(d)),
    sec('References', blocks.references(d)),
  ].filter(Boolean);
  return `${sec('Skills', blocks.skillsChips(d))}${small.length ? `<div class="grid2">${small.join('')}</div>` : ''}`;
}

function contactItems(d: CVData): string[] {
  const p = d.personalDetails;
  return [p.location, p.phone, p.email, p.linkedin, p.github, p.portfolio].filter(Boolean) as string[];
}

function nameBlock(d: CVData): string {
  const p = d.personalDetails;
  return `<div class="name">${esc(p.name)}</div>${p.title ? `<div class="jt">${esc(p.title)}</div>` : ''}`;
}

function contactInline(d: CVData, sep = '  |  '): string {
  return contactItems(d).map(esc).join(sep);
}

function contactStack(d: CVData): string {
  const items = contactItems(d);
  return items.length ? `<ul class="contact">${items.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '';
}

// ── CSS ────────────────────────────────────────────────────────────────────

function headingCss(t: Theme): string {
  const a = t.accent;
  const base = `.h { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; line-height: 1.2; margin-bottom: 6px; font-family: ${t.headingFont || t.font}; }`;
  switch (t.heading) {
    case 'underline':
      return `${base} .main .h, .sec .h { color: ${a}; border-bottom: 1.5px solid ${a}; padding-bottom: 2px; }`;
    case 'bar':
      return `${base} .main .h, .sec .h { color: ${t.text}; border-left: 4px solid ${a}; padding-left: 8px; line-height: 1.2; }`;
    case 'caps-rule':
      return `${base} .main .h, .sec .h { color: ${t.text}; text-align: center; letter-spacing: 3px; border-top: 1px solid ${t.text}; border-bottom: 1px solid ${t.text}; padding: 3px 0; }`;
    case 'box':
      return `${base} .main .h, .sec .h { color: #ffffff; background: ${a}; padding: 3px 10px; }`;
    case 'plain':
      return `${base} .main .h, .sec .h { color: ${a}; letter-spacing: 2px; } .main .h::before, .sec .h::before { content: '// '; opacity: 0.6; }`;
    case 'dot':
      return `${base} .main .h, .sec .h { color: ${t.text}; } .main .h::before, .sec .h::before { content: ''; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${a}; margin-right: 8px; }`;
    case 'pill':
      return `${base} .main .h, .sec .h { display: table; color: ${a}; background: ${a}22; padding: 2px 12px; border-radius: 12px; }`;
  }
}

function css(t: Theme): string {
  const a = t.accent;
  const panelHeading = t.panelBg
    ? `.panel .h { color: ${t.panelText}; background: none; border: 0; border-bottom: 1px solid ${a}; border-radius: 0; padding: 0 0 3px 0; display: block; text-align: left; letter-spacing: 1.5px; }
.panel .h::before { content: none; }`
    : '';
  return `
* { margin: 0; padding: 0; box-sizing: border-box; }
@page { size: A4; margin: 0; }
@media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
html, body { background: #ffffff; }
body { font-family: ${t.font}; color: ${t.text}; }
.page { width: 210mm; height: 297mm; max-height: 297mm; overflow: hidden; background: #ffffff; position: relative; }
.name { font-size: 30px; font-weight: 700; line-height: 1.1; ${t.nameCase === 'none' ? '' : 'text-transform: uppercase; letter-spacing: 1.5px;'} font-family: ${t.headingFont || t.font}; }
.jt { font-size: 14px; margin-top: 5px; color: ${a}; font-weight: 600; }
.contact-line { font-size: 10px; color: ${t.muted}; margin-top: 8px; line-height: 1.5; }
.contact { list-style: none; font-size: 10px; line-height: 1.5; }
.contact li { margin-bottom: 4px; word-break: break-word; }
.sec { margin-bottom: 10px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; column-gap: 10mm; }
${headingCss(t)}
.p { font-size: 11px; line-height: 1.45; }
.entry { margin-bottom: 7px; }
.entry.sm { margin-bottom: 6px; }
.row { display: flex; justify-content: space-between; gap: 8px; }
.role { font-size: 11px; font-weight: 700; }
.yrs { font-size: 10px; color: ${t.muted}; white-space: nowrap; }
.co { font-size: 10px; color: ${t.muted}; margin-top: 1px; }
.bl { margin: 3px 0 0 15px; font-size: 10px; line-height: 1.38; }
.bl li { margin-bottom: 1px; }
.plain { list-style: none; font-size: 10px; line-height: 1.5; }
.plain li { margin-bottom: 3px; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; }
.chip { font-size: 10px; padding: 3px 9px; border-radius: 10px; background: ${a}22; color: ${t.text}; }
.panel { background: ${t.panelBg || 'transparent'}; color: ${t.panelText || t.text}; }
.panel .co, .panel .yrs { color: ${t.panelText || t.muted}; opacity: 0.75; }
.panel .name { color: ${t.panelText || t.text}; font-size: 24px; }
.panel .jt { color: ${t.panelAccent || a}; }
.panel .contact-line { color: ${t.panelText || t.muted}; opacity: 0.85; }
${panelHeading}
`;
}

// ── layouts ────────────────────────────────────────────────────────────────

function shell(t: Theme, body: string, extraCss = ''): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>CV</title>
<style>${css(t)}${extraCss}</style>
</head>
<body>${body}</body>
</html>`;
}

function layoutSingle(t: Theme, d: CVData): string {
  const align = t.headerAlign === 'center' ? 'text-align: center;' : '';
  return shell(
    t,
    `<div class="page content main">
  <header class="hd">${nameBlock(d)}<div class="contact-line">${contactInline(d)}</div></header>
  ${mainSections(d)}
  ${lowerSections(d)}
</div>`,
    `.page { padding: 12mm 15mm; } .hd { margin-bottom: 14px; ${align} padding-bottom: 10px; border-bottom: 2px solid ${t.accent}; }`
  );
}

function layoutCentered(t: Theme, d: CVData): string {
  return shell(
    t,
    `<div class="page content main">
  <header class="hd">${nameBlock(d)}<div class="contact-line">${contactInline(d, '  •  ')}</div></header>
  ${mainSections(d)}
  ${lowerSections(d)}
</div>`,
    `.page { padding: 12mm 15mm; } .hd { text-align: center; margin-bottom: 12px; padding: 2px 0 9px; border-bottom: 1px solid ${t.muted}; } .jt { color: ${t.muted}; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; font-size: 12px; }`
  );
}

function layoutTimeline(t: Theme, d: CVData): string {
  return shell(
    t,
    `<div class="page content main">
  <header class="hd">${nameBlock(d)}<div class="contact-line">${contactInline(d)}</div></header>
  ${mainSections(d, true)}
  ${lowerSections(d)}
</div>`,
    `.page { padding: 12mm 15mm; } .hd { margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px solid ${t.accent}; }
.tl .entry { margin-bottom: 5px; position: relative; border-left: 2px solid ${t.accent}55; padding-left: 14px; margin-left: 4px; }
.tl .entry::before { content: ''; position: absolute; left: -6px; top: 2px; width: 10px; height: 10px; border-radius: 50%; background: ${t.accent}; border: 2px solid #ffffff; }`
  );
}

function layoutSidebar(t: Theme, d: CVData, side: 'left' | 'right'): string {
  const inPanel = !!t.nameInPanel;
  const panel = `<aside class="panel side">
  ${inPanel ? `<div class="hd">${nameBlock(d)}</div>` : ''}
  <section class="sec"><h2 class="h">Contact</h2>${contactStack(d)}</section>
  ${sideSections(d, true)}
</aside>`;
  const main = `<div class="main body">
  ${inPanel ? '' : `<header class="hd">${nameBlock(d)}</header>`}
  ${mainSections(d)}
</div>`;
  const cols = side === 'left' ? '68mm 1fr' : '1fr 68mm';
  return shell(
    t,
    `<div class="page content grid">${side === 'left' ? panel + main : main + panel}</div>`,
    `.grid { display: grid; grid-template-columns: ${cols}; }
.side { padding: 14mm 7mm; height: 297mm; } .body { padding: 14mm 11mm; }
.side .hd { margin-bottom: 18px; } .side .name { font-size: 22px; } .side .jt { font-size: 12px; }
.body .hd { margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid ${t.accent}; }`
  );
}

function layoutBanner(t: Theme, d: CVData): string {
  const two = t.bodyCols === 2;
  const body = two
    ? `<div class="cols"><div class="main">${mainSections(d)}</div><div class="main rail">${sideSections(d, false)}</div></div>`
    : `<div class="main body1">${mainSections(d)}${lowerSections(d)}</div>`;
  return shell(
    t,
    `<div class="page content">
  <header class="panel band">${nameBlock(d)}<div class="contact-line">${contactInline(d, '   •   ')}</div></header>
  ${body}
</div>`,
    `.band { padding: 10mm 15mm 7mm; } .band .name { font-size: 28px; }
.cols { display: grid; grid-template-columns: 1fr 62mm; gap: 8mm; padding: 7mm 15mm; }
.body1 { padding: 6mm 15mm; }`
  );
}

function layoutTwoCol(t: Theme, d: CVData): string {
  return shell(
    t,
    `<div class="page content">
  <header class="hd main">${nameBlock(d)}<div class="contact-line">${contactInline(d)}</div></header>
  <div class="cols"><div class="main">${mainSections(d)}</div><div class="main rail">${sideSections(d, false)}</div></div>
</div>`,
    `.page { padding: 13mm 16mm; } .hd { padding-bottom: 10px; border-bottom: 3px solid ${t.accent}; margin-bottom: 12px; }
.cols { display: grid; grid-template-columns: 1fr 58mm; gap: 8mm; }
.rail { border-left: 1px solid ${t.accent}55; padding-left: 6mm; }`
  );
}

function render(themeId: string, d: CVData): string {
  const t = EXTRA_CV_THEMES[themeId];
  switch (t.layout) {
    case 'sidebar-left': return layoutSidebar(t, d, 'left');
    case 'sidebar-right': return layoutSidebar(t, d, 'right');
    case 'banner': return layoutBanner(t, d);
    case 'twocol': return layoutTwoCol(t, d);
    case 'timeline': return layoutTimeline(t, d);
    case 'centered': return layoutCentered(t, d);
    default: return layoutSingle(t, d);
  }
}

/** Renderer lookup used by cv-renderer.ts for any id it doesn't handle itself. */
export function renderExtraCVTemplate(templateId: string, data: CVData): string | null {
  return EXTRA_CV_THEMES[templateId] ? render(templateId, data) : null;
}
