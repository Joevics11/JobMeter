import { parseRecipient, safeDisplayName, isValidEmail } from './common.ts';
import { mapOnboardingToCVData } from './cvdata.ts';
import { applyTailoring, buildPrompt, fallbackParagraphs } from './tailor.ts';
import { buildCvDocxBase64 } from './cvdocx.ts';
import { buildBodyHtml, buildBodyText, buildMailto, buildSubject } from './email.ts';

function assert(c: unknown, m: string) { if (!c) throw new Error('FAIL: ' + m); console.log('ok  -', m); }
function eq(a: unknown, b: unknown, m: string) { assert(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)})`); }

// 1. recipient parsing, using real shapes found in the jobs table
eq(parseRecipient('mailto:recruitment@erth.ae'), 'recruitment@erth.ae', 'mailto: prefix stripped');
eq(parseRecipient('hr@saashealthcare.com / gene.pe@saashealthcare.com'), 'hr@saashealthcare.com', 'two addresses -> first only');
eq(parseRecipient('mailto:Jobs@X.com?subject=Hi%20there&cc=a@b.com'), 'jobs@x.com', 'mailto query/cc dropped');
eq(parseRecipient('not an email'), null, 'garbage -> null');
eq(parseRecipient(undefined), null, 'undefined -> null');
eq(parseRecipient('a@b.com\r\nBcc: victim@x.com'), 'a@b.com', 'CRLF header injection -> single clean address');
assert(!isValidEmail('a@b.com,c@d.com'), 'comma list is not a valid single email');
eq(safeDisplayName('Jane "Evil" <x@y.com>\r\nBcc: z'), 'Jane Evil x@y.com Bcc z', 'display name sanitised');

// 2. mapping
const row = {
  cv_name: 'Amina Yusuf', cv_email: 'amina@example.com', cv_phone: '+234 800 000 0000', cv_location: 'Lagos',
  cv_summary: 'Accountant with experience in audit and reporting. Strong Excel skills.',
  cv_roles: ['Accountant', 'Finance Officer'], cv_skills: ['Excel', 'QuickBooks', 'IFRS', 'Payroll'],
  cv_work_experience: [
    { title: 'Accountant', company: 'Acme Ltd', duration: '2021 - Present', description: 'Prepared monthly reports. Reconciled bank accounts. Ran payroll.' },
    { title: 'Intern', company: 'Beta LLC', duration: '2020', description: 'Assisted audits.' },
  ],
  cv_education: [{ degree: 'BSc Accounting', institution: 'UNILAG', year: '2020' }],
  cv_languages: ['English', 'Hausa'],
};
const cv = mapOnboardingToCVData(row);
eq(cv.experience!.length, 2, 'experience mapped');
eq(cv.experience![0].bullets.length, 3, 'description split into bullets');

const job = {
  title: 'Senior Accountant', company: { name: 'Zenith Foods' }, location: { city: 'Lagos', country: 'Nigeria' },
  description: 'We need an accountant to run month-end close.', responsibilities: ['Month-end close', 'Payroll'],
  qualifications: ['BSc Accounting'], skills_required: ['Excel', 'SAP'],
};
const prompt = buildPrompt(cv, job);
assert(!prompt.includes('COMPANY_HINT'), 'prompt has no leftover template token');
assert(prompt.includes('Zenith Foods') && prompt.includes('Amina Yusuf'), 'prompt contains job + candidate');

// 3. guards against a misbehaving model
const evil = {
  cv: {
    title: 'Senior Accountant',
    summary: 'Chartered accountant with 12 years at Google. Skilled in SAP.',
    roles: ['Senior Accountant'],
    skills: ['SAP', 'Excel', 'excel', 'IFRS', 'Kubernetes'],             // SAP + Kubernetes are not in the CV
    experience: [
      { bullets: ['Led month-end close and payroll for the finance team.', 'Reconciled bank accounts.'] },
      { bullets: ['[Insert achievement here]'] },                         // placeholder -> must be rejected
    ],
  },
  email: { paragraphs: ['I am applying for the Senior Accountant role at Zenith Foods; my experience closing the books monthly fits.', 'I am available to discuss the role at your convenience.'] },
};
const t = applyTailoring(cv, evil, job);
eq(t.cv.summary, cv.summary, 'fabricated summary (12 years at Google / SAP) rejected, original kept');
assert(t.warnings.some((w) => w.includes('summary rejected')), 'rejection recorded in warnings');
const lie = applyTailoring(cv, { cv: { experience: [{ bullets: ['Managed a team of 40 engineers at Microsoft.'] }, { bullets: ['Assisted audits.'] }] }, email: { paragraphs: ['I have 9 years of SAP experience and would love to join Zenith Foods.', 'Happy to discuss.'] } }, job);
eq(lie.cv.experience![0].bullets, cv.experience![0].bullets, 'fabricated bullet (40 engineers, Microsoft) rejected');
assert(!lie.paragraphs.join(' ').includes('SAP'), 'fabricated email claim (9 years, SAP) rejected -> fallback');
const fine = applyTailoring(cv, { cv: { summary: 'Accountant with experience in audit and reporting, strong in Excel and IFRS.' }, email: { paragraphs: ['I am applying for the Senior Accountant role at Zenith Foods; my Excel and payroll experience in Lagos fits the role.', 'I am available to discuss at your convenience.'] } }, job);
assert(fine.cv.summary.includes('IFRS') && fine.aiTailored, 'legitimate rewording using CV facts accepted');
assert(fine.paragraphs[0].includes('Lagos'), 'legitimate email using CV + job facts accepted');
eq(t.cv.skills, ['Excel', 'IFRS'], 'invented skills (SAP, Kubernetes) removed, duplicates removed');
eq(t.cv.experience![0].company, 'Acme Ltd', 'company unchanged');
eq(t.cv.experience![0].years, '2021 - Present', 'dates unchanged');
eq(t.cv.experience![0].bullets[0], 'Led month-end close and payroll for the finance team.', 'reworded bullet accepted');
eq(t.cv.experience![1].bullets, cv.experience![1].bullets, 'placeholder bullet rejected, original kept');
eq(t.cv.education, cv.education, 'education untouched');
assert(t.aiTailored, 'marked ai tailored');

const bad = applyTailoring(cv, { cv: { experience: [{ bullets: ['x'] }] }, email: { paragraphs: ['[Company] role', 'ok'] } }, job);
eq(bad.cv.experience, cv.experience, 'length mismatch keeps all original bullets');
assert(bad.paragraphs.length === 2 && !bad.paragraphs.join(' ').includes('['), 'placeholder email -> deterministic fallback');
assert(!bad.aiTailored, 'fallback marked as not ai tailored');
const none = applyTailoring(cv, null, job);
assert(none.paragraphs.length === 2, 'null AI response handled');
console.log('fallback email:', JSON.stringify(fallbackParagraphs(cv, job)));

// 4. docx
const b64 = await buildCvDocxBase64(t.cv);
const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
assert(bytes[0] === 0x50 && bytes[1] === 0x4b, `docx is a zip (${bytes.length} bytes)`);
await Deno.writeFile('/tmp/test_cv.docx', bytes);

// 5. email
eq(buildSubject('Senior\r\nAccountant', 'Amina Yusuf'), 'Application for Senior Accountant – Amina Yusuf', 'subject is one clean line');
const text = buildBodyText(t.cv, job, t.paragraphs);
const html = buildBodyHtml({ ...t.cv, personalDetails: { ...t.cv.personalDetails, name: '<b>Amina</b>' } }, job, ['Hello <script>alert(1)</script>'.padEnd(30, '.')]);
assert(!html.includes('<script>') && html.includes('&lt;b&gt;Amina'), 'html escapes user content');
const mailto = buildMailto('hr@zenith.com', buildSubject(job.title, 'Amina Yusuf'), text);
console.log('typical text body chars:', text.length, ' mailto length:', mailto.length);
assert(mailto.length < 1900, 'mailto under 1900 chars');
console.log('\n----- sample email -----\n' + text);
console.log('ALL TESTS PASSED');
