// lib/payeCalc.ts
// Nigeria PAYE under the Nigeria Tax Act 2025 (effective 1 January 2026).
// Pure functions: the calculator UI and the worked examples on the SEO page
// both call this, so the numbers published on the page cannot drift from what
// the calculator actually computes.

export const TAX_BANDS = [
  { min: 0, max: 800_000, rate: 0 },
  { min: 800_000, max: 3_000_000, rate: 15 },
  { min: 3_000_000, max: 12_000_000, rate: 18 },
  { min: 12_000_000, max: 25_000_000, rate: 21 },
  { min: 25_000_000, max: 50_000_000, rate: 23 },
  { min: 50_000_000, max: Infinity, rate: 25 },
] as const;

export const RENT_RELIEF_CAP = 500_000;
export const RENT_RELIEF_RATE = 0.2;

export interface PAYEInput {
  /** All figures are MONTHLY naira except annualRent. */
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  otherAllowances: number;
  annualRent: number;
  includeNHF: boolean;
  /** Employee pension contribution rate in percent (statutory minimum 8). */
  pensionRate: number;
  /**
   * Other allowable deductions under the Nigeria Tax Act 2025, as ANNUAL naira.
   * They reduce chargeable income (and so tax) but are not taken from the pay
   * slip, so they do not change gross or net pay.
   */
  nhis?: number; // NHIS contributions (proof of payment required)
  lifeInsurance?: number; // premiums on own or spouse's life / deferred annuity
  mortgageInterest?: number; // interest on a loan for an owner-occupied home
}

export interface PAYEResult {
  grossAnnual: number;
  grossMonthly: number;
  pension: number;
  nhf: number;
  rentRelief: number;
  otherDeductions: number;
  chargeableIncome: number;
  annualTax: number;
  monthlyTax: number;
  netAnnual: number;
  netMonthly: number;
  effectiveRate: number;
}

export function calculatePAYE(input: PAYEInput): PAYEResult {
  const {
    basicSalary,
    housingAllowance,
    transportAllowance,
    otherAllowances,
    annualRent,
    includeNHF,
    pensionRate,
    nhis = 0,
    lifeInsurance = 0,
    mortgageInterest = 0,
  } = input;

  const grossMonthly = basicSalary + housingAllowance + transportAllowance + otherAllowances;
  const grossAnnual = grossMonthly * 12;

  // Pension is charged on basic + housing + transport only.
  const qualifyingEmoluments = basicSalary + housingAllowance + transportAllowance;
  const pension = ((qualifyingEmoluments * pensionRate) / 100) * 12;

  // NHF: 2.5% of basic salary.
  const nhf = includeNHF ? ((basicSalary * 2.5) / 100) * 12 : 0;

  // Rent relief: lesser of 20% of annual rent or ₦500,000.
  const rentRelief = Math.min(RENT_RELIEF_CAP, annualRent * RENT_RELIEF_RATE);

  const otherDeductions = Math.max(0, nhis) + Math.max(0, lifeInsurance) + Math.max(0, mortgageInterest);

  const chargeableIncome = Math.max(0, grossAnnual - pension - nhf - rentRelief - otherDeductions);

  let annualTax = 0;
  let remaining = chargeableIncome;
  for (const band of TAX_BANDS) {
    if (remaining <= 0) break;
    const inBand = Math.min(remaining, band.max - band.min);
    annualTax += inBand * (band.rate / 100);
    remaining -= inBand;
  }

  const monthlyTax = annualTax / 12;
  const netAnnual = grossAnnual - annualTax - pension - nhf;
  const netMonthly = netAnnual / 12;
  const effectiveRate = grossAnnual > 0 ? (annualTax / grossAnnual) * 100 : 0;

  return {
    grossAnnual,
    grossMonthly,
    pension,
    nhf,
    rentRelief,
    otherDeductions,
    chargeableIncome,
    annualTax,
    monthlyTax,
    netAnnual,
    netMonthly,
    effectiveRate,
  };
}
