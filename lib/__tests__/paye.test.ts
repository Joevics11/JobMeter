// Standalone test runner — run with: npx tsx lib/__tests__/paye.test.ts
import { calculatePAYE, type PAYEInput } from '../payeCalc';

let passed = 0;
let failed = 0;
function eq(actual: number, expected: number, description: string) {
  if (Math.abs(actual - expected) < 0.5) passed++;
  else {
    failed++;
    console.error(`FAIL: ${description} — expected ${expected}, got ${actual}`);
  }
}

const base: PAYEInput = {
  basicSalary: 0,
  housingAllowance: 0,
  transportAllowance: 0,
  otherAllowances: 0,
  annualRent: 0,
  includeNHF: false,
  pensionRate: 8,
};

// Zero input
eq(calculatePAYE(base).annualTax, 0, 'zero income pays zero tax');

// Chargeable income at or below ₦800,000 is tax-free.
// ₦60,000/month = ₦720,000/yr, all qualifying, 8% pension → ₦662,400 chargeable.
eq(calculatePAYE({ ...base, basicSalary: 60_000 }).annualTax, 0, 'below threshold pays zero tax');

// Exactly at the threshold: gross ₦869,565.22 is awkward, so test the band edge
// through rent-free income where pension is 0%.
eq(calculatePAYE({ ...base, basicSalary: 800_000 / 12, pensionRate: 0 }).annualTax, 0, 'exactly ₦800,000 pays zero tax');

// ₦80,000/month: 960,000 − 76,800 pension = 883,200 chargeable → 83,200 × 15% = 12,480
eq(calculatePAYE({ ...base, basicSalary: 80_000 }).annualTax, 12_480, '₦80k/month annual tax');

// ₦400,000/month: 4,800,000 − 384,000 = 4,416,000
// 2,200,000 × 15% + 1,416,000 × 18% = 330,000 + 254,880 = 584,880
eq(calculatePAYE({ ...base, basicSalary: 400_000 }).annualTax, 584_880, '₦400k/month annual tax');

// ₦1,500,000/month: 18,000,000 − 1,440,000 = 16,560,000
// 330,000 + 9,000,000 × 18% (1,620,000) + 4,560,000 × 21% (957,600) = 2,907,600
eq(calculatePAYE({ ...base, basicSalary: 1_500_000 }).annualTax, 2_907_600, '₦1.5M/month annual tax');

// Rent relief: lesser of 20% of rent or ₦500,000
eq(calculatePAYE({ ...base, annualRent: 1_000_000 }).rentRelief, 200_000, 'rent relief is 20% of rent');
eq(calculatePAYE({ ...base, annualRent: 5_000_000 }).rentRelief, 500_000, 'rent relief capped at ₦500,000');

// Rent relief lowers tax: ₦400k/month with ₦3M rent → relief 500,000 → chargeable 3,916,000
// 330,000 + 916,000 × 18% = 494,880
eq(calculatePAYE({ ...base, basicSalary: 400_000, annualRent: 3_000_000 }).annualTax, 494_880, 'rent relief applied before bands');

// NHF is 2.5% of basic only; pension excludes "other allowances"
const r = calculatePAYE({ ...base, basicSalary: 200_000, otherAllowances: 100_000, includeNHF: true });
eq(r.nhf, 60_000, 'NHF = 2.5% of basic × 12');
eq(r.pension, 192_000, 'pension excludes other allowances');

// Other allowable deductions (NHIS, life insurance, mortgage interest) lower
// chargeable income but never gross or net pay.
// ₦400k/month: chargeable 4,416,000 − 300,000 (NHIS 100k + life 50k + mortgage 150k) = 4,116,000
// 330,000 + 1,116,000 × 18% = 530,880
const extra = calculatePAYE({ ...base, basicSalary: 400_000, nhis: 100_000, lifeInsurance: 50_000, mortgageInterest: 150_000 });
eq(extra.otherDeductions, 300_000, 'other deductions are summed');
eq(extra.annualTax, 530_880, 'other deductions reduce chargeable income before bands');
eq(extra.grossAnnual, 4_800_000, 'other deductions do not change gross pay');
eq(extra.netAnnual, 4_800_000 - 530_880 - 384_000, 'other deductions are not taken from net pay');
eq(calculatePAYE({ ...base, basicSalary: 400_000, nhis: -5000 }).annualTax, 584_880, 'negative deduction inputs are ignored');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
