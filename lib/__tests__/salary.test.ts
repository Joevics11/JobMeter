// Standalone test runner — run with: npx tsx lib/__tests__/salary.test.ts
import { slugify, SALARY_ROLES, ROLE_BY_SLUG, SALARY_COUNTRIES } from '../salarySlugs';
import { countWords, isPublishable, MIN_WORDS, type SalaryPageRow } from '../salaryPages';
import { GCC_SALARY_DATA } from '../salaryData';

let passed = 0, failed = 0;
function ok(cond: boolean, msg: string) { if (cond) passed++; else { failed++; console.error('FAIL:', msg); } }

// slugs
ok(slugify('Software Engineer') === 'software-engineer', 'basic slug');
ok(slugify('FP&A Manager') === 'fpa-manager', 'ampersand');
ok(slugify('Mobile App Developer (iOS/Android)') === 'mobile-app-developer-ios-android', 'parens and slash');
ok(slugify('Business Analyst (IT)') === 'business-analyst-it', 'trailing parens');
ok(new Set(SALARY_ROLES.map((r) => r.slug)).size === SALARY_ROLES.length, 'role slugs are unique');
ok(SALARY_ROLES.every((r) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug)), 'role slugs are url-safe');
ok(ROLE_BY_SLUG['software-engineer']?.name === 'Software Engineer', 'role lookup');
ok(SALARY_COUNTRIES.every((c) => !c.dataKey || GCC_SALARY_DATA[c.dataKey]), 'every dataKey exists in salaryData');

// word counting
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
ok(countWords(words(10)) === 10, 'counts plain words');
ok(countWords('# Heading\n\n- item one\n- item two') === 5, 'ignores markdown punctuation');
ok(countWords('[link text](https://example.com/long/url) after') === 3, 'keeps link text, drops url');
ok(countWords('<div class="x">hello</div>') === 1, 'strips html tags');
ok(countWords('') === 0 && countWords(null) === 0, 'empty content');

// the gate
const good: SalaryPageRow = {
  id: '1', role_slug: 'software-engineer', country_slug: 'uae', status: 'published',
  meta_title: 'T', meta_description: 'D', h1_title: 'H', excerpt: null,
  content: words(MIN_WORDS), faqs: [], sources: [], author_name: null,
  published_at: '2026-11-23T00:00:00Z', updated_at: null,
};
ok(isPublishable(good), 'complete row passes');
ok(!isPublishable({ ...good, status: 'draft' }), 'draft is blocked');
ok(!isPublishable({ ...good, content: words(MIN_WORDS - 1) }), 'thin content is blocked');
ok(!isPublishable({ ...good, content: null }), 'missing content is blocked');
ok(!isPublishable({ ...good, role_slug: 'not-a-role' }), 'unknown role is blocked');
ok(!isPublishable({ ...good, country_slug: 'atlantis' }), 'unknown country is blocked');
ok(!isPublishable({ ...good, meta_title: ' ' }), 'blank meta title is blocked');
ok(!isPublishable({ ...good, published_at: null }), 'missing published_at is blocked');
ok(!isPublishable(null), 'null is blocked');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
