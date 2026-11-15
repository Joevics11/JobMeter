// lib/cover-letter-template-pages/cover-letter-designs-extra.ts
// Theme-driven cover letter designs (cl-template-6 and up). Same idea as
// lib/cv-template-pages/cv-designs-extra.ts: each design is a `Theme`
// (layout + colors + fonts) fed through one layout engine, so a new design
// is a ~1-line entry in EXTRA_CL_THEMES plus a row in
// cover-letter-designs-extra-meta.ts.
//
// Conventions kept from cover-letter-renderer.ts:
//  - strict single A4 page; `.page` is the overflow-hidden container that
//    useCoverLetterOverflowCheck() measures (scrollHeight vs clientHeight)
//  - all user text is HTML-escaped; paragraph text may contain newlines

import type { CoverLetterData } from './cover-letter-data-types';

type Layout =
  | 'banner'
  | 'centered'
  | 'leftbar'
  | 'split'
  | 'sidebar-left'
  | 'sidebar-right'
  | 'monogram'
  | 'boxed'
  | 'footer'
  | 'rightalign'
  | 'corner';

interface Theme {
  layout: Layout;
  font: string;
  accent: string; // 6-digit hex
  text: string;
  muted: string;
  panelBg?: string; // banner / sidebar / footer background
  panelText?: string;
  panelAccent?: string; // title colour on the panel (defaults to accent)
  doubleRule?: boolean; // centered: double rule under the letterhead
  upperName?: boolean;
}

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Arial, sans-serif";
const MONO = "'Courier New', Courier, monospace";

export const EXTRA_CL_THEMES: Record<string, Theme> = {
  'cl-template-6': { layout: 'banner', font: SANS, accent: '#1e3a8a', text: '#2d2d2d', muted: '#555555', panelBg: '#1e3a8a', panelText: '#ffffff', panelAccent: '#bfdbfe', upperName: true },
  'cl-template-7': { layout: 'centered', font: SERIF, accent: '#222222', text: '#2a2a2a', muted: '#666666', upperName: true },
  'cl-template-8': { layout: 'leftbar', font: SANS, accent: '#0f766e', text: '#2d2d2d', muted: '#5f6b6b' },
  'cl-template-9': { layout: 'split', font: SANS, accent: '#7c3aed', text: '#2d2d2d', muted: '#666666', upperName: true },
  'cl-template-10': { layout: 'sidebar-left', font: SANS, accent: '#475569', text: '#2d2d2d', muted: '#555555', panelBg: '#334155', panelText: '#f1f5f9', panelAccent: '#cbd5e1' },
  'cl-template-11': { layout: 'sidebar-right', font: SANS, accent: '#b45309', text: '#2d2d2d', muted: '#6b5b4b', panelBg: '#fef3c7', panelText: '#78350f' },
  'cl-template-12': { layout: 'monogram', font: SANS, accent: '#e11d48', text: '#2d2d2d', muted: '#666666' },
  'cl-template-13': { layout: 'boxed', font: SERIF, accent: '#1f2937', text: '#2a2a2a', muted: '#666666', upperName: true },
  'cl-template-14': { layout: 'footer', font: SANS, accent: '#059669', text: '#2d2d2d', muted: '#666666', panelBg: '#059669', panelText: '#ffffff' },
  'cl-template-15': { layout: 'rightalign', font: SANS, accent: '#0ea5e9', text: '#2d2d2d', muted: '#666666' },
  'cl-template-16': { layout: 'corner', font: SANS, accent: '#f97316', text: '#2d2d2d', muted: '#666666', panelBg: '#f97316', panelText: '#ffffff', upperName: true },
  'cl-template-17': { layout: 'banner', font: SERIF, accent: '#d4af37', text: '#2a2a2a', muted: '#666666', panelBg: '#0f172a', panelText: '#f8fafc', upperName: true },
  'cl-template-18': { layout: 'centered', font: SANS, accent: '#db2777', text: '#2d2d2d', muted: '#777777' },
  'cl-template-19': { layout: 'split', font: MONO, accent: '#166534', text: '#1a1a1a', muted: '#555555' },
  'cl-template-20': { layout: 'centered', font: SERIF, accent: '#7f1d1d', text: '#2a2a2a', muted: '#666666', doubleRule: true, upperName: true },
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

function paragraphs(text: string | undefined): string {
  if (!text) return '';
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p class="para">${esc(p)}</p>`)
    .join('');
}

function recipientHtml(d: CoverLetterData): string {
  const { hiringManagerName, companyName, companyAddress } = d.recipient;
  return [hiringManagerName, companyName, companyAddress]
    .filter(Boolean)
    .map((l) => `<div>${esc(l)}</div>`)
    .join('');
}

function salutation(d: CoverLetterData): string {
  return esc(d.salutation) || `Dear ${esc(d.recipient.hiringManagerName) || 'Hiring Manager'},`;
}

function contactItems(d: CoverLetterData): string[] {
  const p = d.personalDetails;
  return [p.email, p.phone, p.location, p.linkedin, p.portfolio].filter(Boolean) as string[];
}

function contactInline(d: CoverLetterData, sep = '  •  '): string {
  return contactItems(d).map(esc).join(sep);
}

function contactStack(d: CoverLetterData): string {
  return contactItems(d)
    .map((c) => `<div class="citem">${esc(c)}</div>`)
    .join('');
}

function initials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const first = parts[0][0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] || '' : '';
  return (first + last).toUpperCase();
}

function nameBlock(d: CoverLetterData): string {
  const p = d.personalDetails;
  return `<div class="name">${esc(p.name)}</div>${p.title ? `<div class="title">${esc(p.title)}</div>` : ''}`;
}

/** The letter itself: date, recipient, salutation, paragraphs, sign-off. */
function letter(d: CoverLetterData): string {
  return `<div class="letter">
  <div class="date">${esc(d.date)}</div>
  <div class="recipient">${recipientHtml(d)}</div>
  <div class="salutation">${salutation(d)}</div>
  ${paragraphs(d.openingParagraph)}
  ${(d.bodyParagraphs || []).map(paragraphs).join('')}
  ${paragraphs(d.closingParagraph)}
  <div class="signoff">${esc(d.signOff) || 'Sincerely,'}</div>
  <div class="signname">${esc(d.personalDetails.name)}</div>
</div>`;
}

// ── CSS ────────────────────────────────────────────────────────────────────

function css(t: Theme): string {
  const a = t.accent;
  return `
* { margin: 0; padding: 0; box-sizing: border-box; }
@page { size: A4; margin: 0; }
@media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
html, body { background: #ffffff; }
body { font-family: ${t.font}; color: ${t.text}; }
.page { width: 210mm; height: 297mm; max-height: 297mm; overflow: hidden; background: #ffffff; position: relative; }
.name { font-size: 26px; font-weight: 700; line-height: 1.15; ${t.upperName ? 'text-transform: uppercase; letter-spacing: 1.5px;' : ''} }
.title { font-size: 13px; margin-top: 3px; color: ${a}; font-weight: 600; }
.contact { font-size: 11px; color: ${t.muted}; margin-top: 8px; line-height: 1.5; }
.citem { font-size: 11px; margin-bottom: 7px; word-break: break-word; }
.letter { font-size: 12px; }
.date { font-size: 12px; margin-bottom: 16px; }
.recipient { font-size: 12px; line-height: 1.5; margin-bottom: 16px; }
.salutation { font-size: 12px; font-weight: 600; margin-bottom: 12px; }
.para { font-size: 12px; line-height: 1.65; margin-bottom: 11px; }
.signoff { font-size: 12px; margin-top: 16px; }
.signname { font-size: 13px; font-weight: 700; margin-top: 30px; color: ${a === '#d4af37' ? t.text : a}; }
`;
}

function shell(t: Theme, body: string, extraCss = ''): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cover Letter</title>
<style>${css(t)}${extraCss}</style>
</head>
<body>${body}</body>
</html>`;
}

// ── layouts ────────────────────────────────────────────────────────────────

function lBanner(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page">
  <header class="band">${nameBlock(d)}<div class="contact">${contactInline(d, '   •   ')}</div></header>
  <div class="pad">${letter(d)}</div>
</div>`,
    `.band { background: ${t.panelBg}; color: ${t.panelText}; padding: 13mm 20mm 9mm; }
.band .name { color: ${t.panelText}; } .band .title { color: ${t.panelAccent || t.accent}; } .band .contact { color: ${t.panelText}; opacity: 0.85; }
${t.accent === '#d4af37' ? `.band { border-bottom: 3px solid ${t.accent}; }` : ''}
.pad { padding: 12mm 20mm 10mm; }`
  );
}

function lCentered(t: Theme, d: CoverLetterData): string {
  const rule = t.doubleRule ? `border-bottom: 4px double ${t.accent};` : `border-bottom: 1px solid ${t.accent};`;
  return shell(
    t,
    `<div class="page pad">
  <header class="hd">${nameBlock(d)}<div class="contact">${contactInline(d)}</div></header>
  ${letter(d)}
</div>`,
    `.pad { padding: 16mm 22mm 12mm; }
.hd { text-align: center; padding-bottom: 12px; margin-bottom: 20px; ${rule} }
.hd .name { color: ${t.accent}; } .hd .title { color: ${t.muted}; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; font-size: 11px; margin-top: 5px; }`
  );
}

function lLeftBar(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page"><div class="bar"></div>
  <div class="pad"><header class="hd">${nameBlock(d)}<div class="contact">${contactInline(d)}</div></header>${letter(d)}</div>
</div>`,
    `.bar { position: absolute; left: 0; top: 0; bottom: 0; width: 8mm; background: ${t.accent}; }
.pad { padding: 16mm 20mm 12mm 22mm; }
.hd { margin-bottom: 20px; } .hd .name { color: ${t.accent}; }`
  );
}

function lSplit(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page pad">
  <header class="hd"><div>${nameBlock(d)}</div><div class="side">${contactStack(d)}</div></header>
  ${letter(d)}
</div>`,
    `.pad { padding: 16mm 20mm 12mm; }
.hd { display: flex; justify-content: space-between; align-items: flex-end; gap: 12mm; padding-bottom: 10px; margin-bottom: 20px; border-bottom: 3px solid ${t.accent}; }
.hd .side { text-align: right; } .hd .citem { margin-bottom: 3px; color: ${t.muted}; }`
  );
}

function lSidebar(t: Theme, d: CoverLetterData, side: 'left' | 'right'): string {
  const panel = `<aside class="side">${nameBlock(d)}<div class="cwrap">${contactStack(d)}</div></aside>`;
  const main = `<div class="main">${letter(d)}</div>`;
  return shell(
    t,
    `<div class="page flex">${side === 'left' ? panel + main : main + panel}</div>`,
    `.flex { display: flex; }
.side { width: 56mm; flex-shrink: 0; background: ${t.panelBg}; color: ${t.panelText}; padding: 18mm 8mm; }
.side .name { font-size: 19px; color: ${t.panelText}; ${t.upperName ? '' : 'text-transform: none; letter-spacing: 0;'} }
.side .title { color: ${t.panelAccent || t.accent}; font-size: 11px; margin-bottom: 20px; }
.cwrap { margin-top: 22px; padding-top: 14px; border-top: 1px solid ${t.panelAccent || t.accent}; } .side .citem { opacity: 0.92; }
.main { flex: 1; min-width: 0; padding: 18mm 16mm 12mm; }`
  );
}

function lMonogram(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page pad">
  <header class="hd"><div class="mono">${esc(initials(d.personalDetails.name))}</div><div>${nameBlock(d)}<div class="contact">${contactInline(d)}</div></div></header>
  ${letter(d)}
</div>`,
    `.pad { padding: 16mm 20mm 12mm; }
.hd { display: flex; align-items: center; gap: 14px; padding-bottom: 12px; margin-bottom: 20px; border-bottom: 1px solid ${t.accent}55; }
.mono { width: 17mm; height: 17mm; border-radius: 50%; background: ${t.accent}; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 700; flex-shrink: 0; letter-spacing: 1px; }
.hd .name { font-size: 24px; }`
  );
}

function lBoxed(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page"><div class="frame"></div><div class="pad">
  <header class="hd">${nameBlock(d)}<div class="contact">${contactInline(d)}</div></header>
  ${letter(d)}
</div></div>`,
    `.frame { position: absolute; top: 8mm; left: 8mm; right: 8mm; bottom: 8mm; border: 1.5px solid ${t.accent}; }
.frame::after { content: ''; position: absolute; top: 2mm; left: 2mm; right: 2mm; bottom: 2mm; border: 0.5px solid ${t.accent}; }
.pad { position: relative; padding: 18mm 24mm 14mm; }
.hd { text-align: center; padding-bottom: 12px; margin-bottom: 18px; border-bottom: 1px solid ${t.accent}; }
.hd .title { color: ${t.muted}; font-weight: 400; font-style: italic; }`
  );
}

function lFooter(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page"><div class="pad">
  <header class="hd">${nameBlock(d)}</header>
  ${letter(d)}
</div>
<footer class="foot">${contactInline(d, '   |   ')}</footer></div>`,
    `.pad { padding: 17mm 22mm 20mm; }
.hd { margin-bottom: 22px; } .hd .name { color: ${t.text}; font-weight: 600; } .hd .title { color: ${t.accent}; }
.foot { position: absolute; left: 0; right: 0; bottom: 0; background: ${t.panelBg}; color: ${t.panelText}; font-size: 10px; text-align: center; padding: 6mm 12mm; }`
  );
}

function lRightAlign(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page pad">
  <header class="hd">${nameBlock(d)}<div class="contact">${contactInline(d)}</div></header>
  ${letter(d)}
</div>`,
    `.pad { padding: 16mm 20mm 12mm; }
.hd { text-align: right; padding-bottom: 10px; margin-bottom: 20px; border-bottom: 2px solid ${t.accent}; } .hd .name { color: ${t.accent}; }`
  );
}

function lCorner(t: Theme, d: CoverLetterData): string {
  return shell(
    t,
    `<div class="page"><div class="corner"></div><div class="pad">
  <header class="hd">${nameBlock(d)}<div class="contact">${contactInline(d)}</div></header>
  ${letter(d)}
</div></div>`,
    `.corner { position: absolute; top: 0; right: 0; width: 62mm; height: 34mm; background: ${t.panelBg}; clip-path: polygon(0 0, 100% 0, 100% 100%); }
.pad { position: relative; padding: 16mm 20mm 12mm; }
.hd { margin-bottom: 22px; max-width: 120mm; } .hd .name { color: ${t.text}; font-size: 28px; } .hd .title { color: ${t.accent}; }`
  );
}

function render(themeId: string, d: CoverLetterData): string {
  const t = EXTRA_CL_THEMES[themeId];
  switch (t.layout) {
    case 'banner': return lBanner(t, d);
    case 'centered': return lCentered(t, d);
    case 'leftbar': return lLeftBar(t, d);
    case 'split': return lSplit(t, d);
    case 'sidebar-left': return lSidebar(t, d, 'left');
    case 'sidebar-right': return lSidebar(t, d, 'right');
    case 'monogram': return lMonogram(t, d);
    case 'boxed': return lBoxed(t, d);
    case 'footer': return lFooter(t, d);
    case 'rightalign': return lRightAlign(t, d);
    case 'corner': return lCorner(t, d);
  }
}

/** Renderer lookup used by cover-letter-renderer.ts for ids it doesn't handle itself. */
export function renderExtraCoverLetterTemplate(designId: string, data: CoverLetterData): string | null {
  return EXTRA_CL_THEMES[designId] ? render(designId, data) : null;
}
