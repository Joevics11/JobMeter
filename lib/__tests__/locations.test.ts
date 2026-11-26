// Standalone test runner — run with: npx tsx lib/__tests__/locations.test.ts
import { ROLE_FAMILIES, familiesForText, jobText, matchesFamily } from '../locations/roleFamilies';
import { isPlainTownAllowed, slugifyPart, townVariants } from '../locations/towns';
import { rpcArgs } from '../locations/fetchJobs';

let passed = 0, failed = 0;
const ok = (c: boolean, m: string) => { if (c) passed++; else { failed++; console.error('FAIL:', m); } };
const t = (title: string, cat = '') => jobText(title, cat);

// role families
ok(new Set(ROLE_FAMILIES.map((f) => f.key)).size === ROLE_FAMILIES.length, 'family keys unique');
ok(matchesFamily(t('Registered Nurse', 'nurse'), 'nursing'), 'nurse matches nursing');
ok(!matchesFamily(t('Nursery School Teacher'), 'nursing'), 'nursery is not nursing');
ok(matchesFamily(t('Nursery School Teacher'), 'teaching'), 'nursery teacher is teaching');
ok(matchesFamily(t('Sales Representative'), 'sales'), 'sales rep is sales');
ok(!matchesFamily(t('Sales Manager'), 'sales'), 'sales manager is not plain sales');
ok(matchesFamily(t('Sales Manager'), 'sales-manager'), 'sales manager family');
ok(!matchesFamily(t('Marketing Manager'), 'marketing'), 'marketing manager not plain marketing');
ok(matchesFamily(t('Marketing Manager'), 'marketing-manager'), 'marketing manager family');
ok(matchesFamily(t('Logistics Specialist Intern', 'Intern'), 'internships'), 'intern role category');
ok(!matchesFamily(t('International Sales Executive'), 'internships'), 'international is not an internship');
ok(!matchesFamily(t('Internal Auditor'), 'internships'), 'internal is not an internship');
ok(matchesFamily(t('Frontend Developer'), 'software'), 'frontend dev is software');
ok(!matchesFamily(t('Software Engineer'), 'engineering'), 'software engineer not generic engineering');
ok(matchesFamily(t('Electrical Engineer'), 'engineering'), 'electrical engineer is engineering');
ok(!matchesFamily(t('Postdoctoral Researcher'), 'medical'), 'postdoctoral is not medical');
ok(familiesForText(t('Social Media Manager')).includes('social-media'), 'social media manager');

// towns
ok(townVariants('Victoria Island').includes('VI'), 'VI is an alias of Victoria Island');
ok(!townVariants('Lekki').includes('Lekki Phase 1'), 'Lekki Phase 1 is NOT merged into Lekki');
ok(!townVariants('Ajah').includes('Sangotedo'), 'Sangotedo is NOT merged into Ajah');
ok(!isPlainTownAllowed('Nigeria', 'Lagos') && !isPlainTownAllowed('Nigeria', 'Abuja'), 'no plain Lagos / Abuja');
ok(isPlainTownAllowed('Nigeria', 'Lekki') && isPlainTownAllowed('Nigeria', 'Ikeja'), 'plain Lekki / Ikeja allowed');
ok(!isPlainTownAllowed('United Arab Emirates', 'Dubai'), 'no plain Dubai');
ok(isPlainTownAllowed('United Arab Emirates', 'Ajman'), 'plain Ajman allowed');
ok(slugifyPart('Victoria Island') === 'victoria-island', 'slug part');

// RPC arguments
const vi = rpcArgs({ country: 'Nigeria', state: 'Lagos', town: 'Victoria Island', role: null });
ok(vi.p_towns!.includes('VI') && vi.p_towns!.includes('Victoria Island'), 'town includes alias spellings');
ok(vi.p_state === null, 'town page ignores state filter (towns are matched directly)');
const lekki = rpcArgs({ country: 'Nigeria', state: 'Lagos', town: 'Lekki', role: null });
ok(lekki.p_towns!.length === 1, 'Lekki matches only Lekki');
const st = rpcArgs({ country: 'Nigeria', state: 'FCT', town: null, role: 'sales' });
ok(st.p_state === 'FCT' && st.p_towns === null, 'state page filters by state');
ok(st.p_inc === 'sales' && st.p_exc === 'manager|head of sales|engineer', 'family include/exclude passed through');
const legacy = rpcArgs({ country: 'United Arab Emirates', state: null, town: null, role: 'doctor' });
ok(legacy.p_inc === 'doctor' && legacy.p_exc === null, 'legacy free-text role still works');
ok(rpcArgs({ country: 'Nigeria', state: null, town: null, role: 'c++ (dev)' }).p_inc === 'c\\+\\+ \\(dev\\)', 'free-text role is regex-escaped');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
