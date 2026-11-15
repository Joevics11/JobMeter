// lib/cover-letter-template-pages/cover-letter-designs-extra-meta.ts
// Metadata for the extra cover letter designs rendered by
// ./cover-letter-designs-extra.ts. Kept separate from the renderer so client
// components can import the design list cheaply. Every `id` here MUST have a
// matching entry in EXTRA_CL_THEMES (checked by scripts/check-template-designs.mjs).

export interface ExtraCoverLetterDesignMeta {
  id: string;
  name: string;
  description: string;
  category: string;
}

export const EXTRA_COVER_LETTER_DESIGN_META: ExtraCoverLetterDesignMeta[] = [
  { id: 'cl-template-6', name: 'Navy Banner', description: 'Full-width navy header band with a clean letter below', category: 'Professional' },
  { id: 'cl-template-7', name: 'Charcoal Centered', description: 'Centered serif letterhead with fine rules', category: 'Classic' },
  { id: 'cl-template-8', name: 'Teal Left Bar', description: 'Slim teal bar down the left edge', category: 'Modern' },
  { id: 'cl-template-9', name: 'Split Rule', description: 'Name on the left, contact details on the right, violet rule', category: 'Modern' },
  { id: 'cl-template-10', name: 'Slate Sidebar', description: 'Slate sidebar carrying your contact details', category: 'Professional' },
  { id: 'cl-template-11', name: 'Warm Right Sidebar', description: 'Warm amber sidebar on the right-hand side', category: 'Creative' },
  { id: 'cl-template-12', name: 'Monogram Circle', description: 'Initials in a rose circle beside your name', category: 'Creative' },
  { id: 'cl-template-13', name: 'Framed Border', description: 'Thin framed page border with a formal serif letterhead', category: 'Executive' },
  { id: 'cl-template-14', name: 'Footer Contact', description: 'Understated header with contact details in a green footer band', category: 'Minimal' },
  { id: 'cl-template-15', name: 'Right Aligned', description: 'Right-aligned sky-blue letterhead', category: 'Modern' },
  { id: 'cl-template-16', name: 'Corner Accent', description: 'Orange corner block with a bold name', category: 'Creative' },
  { id: 'cl-template-17', name: 'Midnight Gold', description: 'Dark banner with gold accents and serif type', category: 'Executive' },
  { id: 'cl-template-18', name: 'Soft Pink Centered', description: 'Light, centered letterhead with pink accents', category: 'Modern' },
  { id: 'cl-template-19', name: 'Typewriter', description: 'Monospace letterhead for technical and creative roles', category: 'Tech' },
  { id: 'cl-template-20', name: 'Burgundy Double Rule', description: 'Formal serif letterhead with a double burgundy rule', category: 'Executive' },
];
