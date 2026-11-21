// Standalone test runner (no jest/vitest in this project) — run with:
//   npx tsx lib/__tests__/sitemap.test.ts
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { buildSitemapIndex, buildUrlset, escapeXml } from '../sitemap';
import { TOOLS_NAV } from '../toolsNav';

let passed = 0;
let failed = 0;

function assert(condition: boolean, description: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${description}`);
  }
}

// ── XML building ──────────────────────────────────────────────────────────
assert(escapeXml(`a&b<c>"d'`) === 'a&amp;b&lt;c&gt;&quot;d&apos;', 'escapeXml escapes all five XML entities');

const urlset = buildUrlset([
  { loc: 'https://x.test/a?x=1&y=2', lastmod: '2026-01-02T03:04:05Z' },
  { loc: 'https://x.test/a?x=1&y=2' },
  { loc: 'https://x.test/b', lastmod: 'not-a-date' },
  { loc: 'https://x.test/c' },
]);
assert(urlset.includes('<urlset'), 'urlset root element');
assert(urlset.includes('x=1&amp;y=2'), 'urlset escapes & in URLs');
assert((urlset.match(/<url>/g) ?? []).length === 3, 'urlset drops duplicate URLs');
assert((urlset.match(/<lastmod>/g) ?? []).length === 1, 'invalid or missing lastmod is omitted, never invented');
assert(!urlset.includes('<changefreq>') && !urlset.includes('<priority>'), 'no changefreq/priority noise');

const index = buildSitemapIndex([{ loc: 'https://x.test/sitemap-a.xml' }]);
assert(index.includes('<sitemapindex'), 'index root element is <sitemapindex>, not <urlset>');
assert(index.includes('<sitemap>') && !index.includes('<url>'), 'index lists <sitemap> entries');

// ── Tool registry vs the app/tools folders ───────────────────────────────
// Every tool folder must be in lib/toolsNav.ts (the sitemap, footer and hub
// all read it). Fails when someone adds a tool and forgets to register it.
const toolsDir = join(__dirname, '..', '..', 'app', 'tools');
const folders = readdirSync(toolsDir).filter(
  (name) => !name.startsWith('_') && statSync(join(toolsDir, name)).isDirectory()
);
const registered = new Set(TOOLS_NAV.map((t) => t.route));
for (const folder of folders) {
  assert(registered.has(`/tools/${folder}`), `tool folder "${folder}" is registered in lib/toolsNav.ts`);
}
for (const tool of TOOLS_NAV.filter((t) => t.route.startsWith('/tools/'))) {
  assert(folders.includes(tool.route.replace('/tools/', '')), `toolsNav entry ${tool.route} has an app/tools folder`);
}
assert(!registered.has('/tools/scam-detector'), 'retired scam-detector is not in the registry');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
