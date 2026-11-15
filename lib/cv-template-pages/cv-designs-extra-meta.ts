// lib/cv-template-pages/cv-designs-extra-meta.ts
// Metadata (id / name / description / category) for the extra CV designs
// rendered by ./cv-designs-extra.ts. Kept separate from the renderer so
// client components can import the design list without pulling in ~700
// lines of HTML-generation code. Every `id` here MUST have a matching
// entry in EXTRA_CV_THEMES in cv-designs-extra.ts (checked by
// scripts/check-template-designs.mjs).

export interface ExtraCVDesignMeta {
  id: string;
  name: string;
  description: string;
  category: string;
}

export const EXTRA_CV_DESIGN_META: ExtraCVDesignMeta[] = [
  { id: 'template-13', name: 'Slate Sidebar', description: 'Dark slate sidebar with sky-blue accents', category: 'Professional' },
  { id: 'template-14', name: 'Emerald Column', description: 'Soft green sidebar, clean and friendly', category: 'Modern' },
  { id: 'template-15', name: 'Right Rail', description: 'Light right-hand rail with indigo headings', category: 'Modern' },
  { id: 'template-16', name: 'Midnight Banner', description: 'Dark banner header with amber accents, two columns', category: 'Executive' },
  { id: 'template-17', name: 'Coral Banner', description: 'Bold coral header band over a single column', category: 'Creative' },
  { id: 'template-18', name: 'Classic Centered', description: 'Traditional centered serif layout', category: 'Classic' },
  { id: 'template-19', name: 'Oxford Serif', description: 'Academic serif with burgundy underlined headings', category: 'Academic' },
  { id: 'template-20', name: 'Timeline Blue', description: 'Experience laid out on a vertical blue timeline', category: 'Professional' },
  { id: 'template-21', name: 'Timeline Teal', description: 'Teal timeline with pill-style section titles', category: 'Modern' },
  { id: 'template-22', name: 'Compact Mono', description: 'Monospace, code-comment headings for technical roles', category: 'Tech' },
  { id: 'template-23', name: 'Ink & Gold', description: 'Navy sidebar with gold serif headings', category: 'Executive' },
  { id: 'template-24', name: 'Violet Split', description: 'Two-column body with violet side-bar headings', category: 'Creative' },
  { id: 'template-25', name: 'Nordic Minimal', description: 'Airy, muted and minimal with letterspaced headings', category: 'Minimal' },
  { id: 'template-26', name: 'Bold Block', description: 'Full-width red name block with boxed headings and a side rail', category: 'Bold' },
  { id: 'template-27', name: 'Peach Sidebar', description: 'Warm peach sidebar with orange accents', category: 'Creative' },
  { id: 'template-28', name: 'Graphite Two-Column', description: 'Neutral grey two-column with thick rules', category: 'Professional' },
  { id: 'template-29', name: 'Forest Banner', description: 'Deep green banner with a single clean column and dot headings', category: 'Professional' },
  { id: 'template-30', name: 'Rose Centered', description: 'Centered header with rose dot headings', category: 'Modern' },
  { id: 'template-31', name: 'Navy Right Sidebar', description: 'Navy right sidebar with a light blue accent', category: 'Executive' },
  { id: 'template-32', name: 'Sunrise Timeline', description: 'Orange timeline with a lively header', category: 'Creative' },
];
