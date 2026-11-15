#!/usr/bin/env node
// Verifies that every extra CV / cover letter design listed in the *-meta.ts
// files has a matching theme in its renderer file (and vice versa), and that
// ids are unique across the base list + extras. Plain text parsing, so it
// runs with bare `node` and no TypeScript tooling.
//
//   node scripts/check-template-designs.mjs

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const checks = [
  {
    label: 'CV',
    meta: 'lib/cv-template-pages/cv-designs-extra-meta.ts',
    renderer: 'lib/cv-template-pages/cv-designs-extra.ts',
    base: 'lib/cv-template-pages/design-list.ts',
    idPattern: /'(template-\d+)'/g,
  },
  {
    label: 'Cover letter',
    meta: 'lib/cover-letter-template-pages/cover-letter-designs-extra-meta.ts',
    renderer: 'lib/cover-letter-template-pages/cover-letter-designs-extra.ts',
    base: 'lib/cover-letter-template-pages/design-list.ts',
    idPattern: /'(cl-template-\d+)'/g,
  },
];

let failed = false;
const fail = (msg) => {
  console.error('  ✗ ' + msg);
  failed = true;
};

for (const c of checks) {
  console.log(`${c.label} designs`);
  const ids = (src) => [...src.matchAll(c.idPattern)].map((m) => m[1]);

  const metaIds = ids(read(c.meta));
  // Renderer ids: only the keys of the theme table (`'id': {`), not other mentions.
  const themeIds = [...read(c.renderer).matchAll(new RegExp(c.idPattern.source + '\\s*:\\s*\\{', 'g'))].map((m) => m[1]);
  // Base ids: only entries declared as `id: '...'` in the hand-written list.
  const baseIds = [...read(c.base).matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);

  const dupes = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
  for (const d of dupes(metaIds)) fail(`duplicate id in meta: ${d}`);
  for (const d of dupes(themeIds)) fail(`duplicate theme: ${d}`);
  for (const id of metaIds) if (!themeIds.includes(id)) fail(`${id} is in the meta list but has no theme in ${c.renderer}`);
  for (const id of themeIds) if (!metaIds.includes(id)) fail(`${id} has a theme but is missing from ${c.meta}`);
  for (const id of metaIds) if (baseIds.includes(id)) fail(`${id} collides with a base design in ${c.base}`);

  console.log(`  ${metaIds.length} extra designs, ${baseIds.length} base designs`);
}

if (failed) {
  console.error('\nTemplate design check FAILED');
  process.exit(1);
}
console.log('\nTemplate design check passed');
