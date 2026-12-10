import { describe, expect, it } from 'vitest';
import { incomeTax, salaryFromGross, salaryFromNet } from '../src/tax.js';
import { yearlySubsidy, taxRefund } from '../src/subsidy.js';
import { accumulateEtf, annuity, withdrawEtf } from '../src/invest.js';
import { pensionTaxableShare, statutoryPension } from '../src/pension.js';
import { simulate } from '../src/model.js';

const base = {
  birthYear: 1990, netMonthly: 2800, married: false, childBirthYears: [], childUntilAge: 18,
  careerStartAge: 22, retirementAge: 67, monthly: 150, returnRate: 0.06, payoutReturnRate: 0.04,
  inflation: 0.02, avdCost: 0.01, etfCost: 0.002, payoutMode: 'plan', planEndAge: 85,
  lumpShare: 0, annuityFactor: 30,
};

describe('subsidy', () => {
  it.each([[120, 60], [360, 180], [1800, 540], [3000, 540]])('basic for %i is %i', (own, basic) => {
    expect(yearlySubsidy({ own }).basic).toBe(basic);
  });
  it('pays nothing below the minimum contribution', () => {
    expect(yearlySubsidy({ own: 119, eligibleChildren: 2 }).total).toBe(0);
  });
  it('matches child allowance up to 300 per child', () => {
    expect(yearlySubsidy({ own: 120, eligibleChildren: 2 }).children).toBe(240);
    expect(yearlySubsidy({ own: 1800, eligibleChildren: 2 }).children).toBe(600);
  });
  it('adds the young saver bonus once', () => {
    expect(yearlySubsidy({ own: 360, ageAtYearStart: 22, bonusUsed: false }).bonus).toBe(200);
    expect(yearlySubsidy({ own: 360, ageAtYearStart: 25, bonusUsed: false }).bonus).toBe(0);
  });
  it('only refunds tax beyond the allowances', () => {
    expect(taxRefund({ own: 1800, subsidy: 540, taxable: 10000 })).toBe(0);
    expect(taxRefund({ own: 1800, subsidy: 540, taxable: 60000 })).toBeGreaterThan(200);
  });
});

describe('tax and pension', () => {
  it('follows the 2026 tariff', () => {
    expect(incomeTax(12348)).toBe(0);
    expect(incomeTax(30000)).toBe(4217);
    expect(incomeTax(100000, true)).toBe(2 * incomeTax(50000));
  });
  it('inverts net to gross salary', () => {
    expect(salaryFromNet(salaryFromGross(50000).net).gross).toBeCloseTo(50000, -1);
  });
  it('gives one point per year at average salary', () => {
    const result = statutoryPension({
      gross: 51944, workYears: 45, retirementAge: 67, retirementYear: 2060, childless: false,
    });
    expect(result.points).toBeCloseTo(45);
    expect(result.grossYearly).toBeCloseTo(45 * 42.52 * 12);
  });
  it('raises the taxable pension share', () => {
    expect(pensionTaxableShare(2026)).toBeCloseTo(0.84);
    expect(pensionTaxableShare(2058)).toBe(1);
  });
});

describe('investing', () => {
  it('pays out exactly the capital', () => {
    const payment = annuity(100000, 0.04, 18);
    let rest = 100000;
    for (let i = 0; i < 18; i++) rest = (rest - payment) * 1.04;
    expect(rest).toBeCloseTo(0, 4);
  });
  it('does not tax an ETF without gains', () => {
    const etf = accumulateEtf([1000, 1000], 0);
    expect(etf.value).toBe(2000);
    expect(withdrawEtf(etf, 0, 2)[0].net).toBe(1000);
  });
});

describe('simulate', () => {
  it('produces a plausible result', () => {
    const result = simulate(base);
    expect(result.years).toBe(30);
    expect(result.pension.netMonthly).toBeGreaterThan(1000);
    expect(result.monthlyExtra.avd).toBeGreaterThan(0);
    expect(result.breakEvenAge).toBeGreaterThan(67);
  });
  it('keeps paying a lifelong annuity after the plan end', () => {
    const { series } = simulate({ ...base, payoutMode: 'annuity' });
    expect(series.at(-1).avd).toBeGreaterThan(series.at(-2).avd);
  });
  it('stops the payout plan at its end', () => {
    const { series } = simulate(base);
    expect(series.at(-1).avd).toBe(series.at(-2).avd);
  });
  it('reports when there is no saving time left', () => {
    expect(simulate({ ...base, birthYear: 1955 }).error).toBeTruthy();
  });
});
