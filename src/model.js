import { PAYOUT, START_YEAR } from './rules.js';
import { salaryFromNet, totalIncomeTax } from './tax.js';
import { statutoryPension } from './pension.js';
import { taxRefund, yearlySubsidy } from './subsidy.js';
import { accumulateEtf, annuity, withdrawEtf } from './invest.js';

export const CHART_END_AGE = 100;

export function simulate(input) {
  const {
    birthYear, netMonthly, married, childBirthYears, childUntilAge, careerStartAge,
    retirementAge, monthly, returnRate, payoutReturnRate, inflation, avdCost, etfCost,
    payoutMode, planEndAge, lumpShare, annuityFactor,
  } = input;

  const startAge = START_YEAR - birthYear;
  const years = retirementAge - startAge;
  if (years < 1) return { error: 'Bei diesem Jahrgang bleibt bis zur Rente keine Ansparzeit.' };

  const retirementYear = START_YEAR + years;
  const childless = childBirthYears.length === 0;
  const salary = salaryFromNet(netMonthly * 12, { married, childless });
  const pension = statutoryPension({
    gross: salary.gross,
    workYears: Math.max(0, retirementAge - careerStartAge),
    retirementAge,
    retirementYear,
    childless,
  });
  const pensionTax = totalIncomeTax(pension.taxable, married);
  const pensionNet = pension.grossYearly - pension.social - pensionTax;

  const own = monthly * 12;
  const growth = returnRate - avdCost;
  let capital = 0;
  let bonusUsed = false;
  const sums = { own: 0, subsidy: 0, refund: 0 };
  const etfContributions = [];
  let firstYear;

  for (let i = 0; i < years; i++) {
    const year = START_YEAR + i;
    const eligibleChildren = childBirthYears
      .filter((born) => year >= born && year - born < childUntilAge).length;
    const subsidy = yearlySubsidy({ own, eligibleChildren, ageAtYearStart: startAge + i - 1, bonusUsed });
    if (subsidy.bonus) bonusUsed = true;
    const priceLevel = (1 + inflation) ** i;
    const refund = taxRefund({
      own,
      subsidy: subsidy.total,
      taxable: salary.taxable * priceLevel,
      married,
    });
    capital = capital * (1 + growth) + (own + subsidy.total) * (1 + growth / 2);
    sums.own += own;
    sums.subsidy += subsidy.total;
    sums.refund += refund;
    firstYear ??= { subsidy: subsidy.total, refund };
    etfContributions.push(Math.max(0, own - refund));
  }

  const etf = accumulateEtf(etfContributions, returnRate - etfCost);
  const deflate = (1 + inflation) ** (retirementYear - 2026);
  const extraTax = (amount, level) =>
    (totalIncomeTax(pension.taxable + amount / level, married) - pensionTax) * level;

  const lump = capital * lumpShare;
  const remaining = capital - lump;
  const planYears = Math.max(planEndAge, PAYOUT.minPlanEnd) - retirementAge;
  const lifelong = payoutMode === 'annuity';
  const payoutRate = payoutReturnRate - avdCost;
  const avdYearly = lifelong
    ? remaining / 10000 * annuityFactor * 12
    : annuity(remaining, payoutRate, planYears);
  const etfPayments = withdrawEtf(etf, payoutReturnRate - etfCost, planYears);

  const lumpNet = lump - extraTax(lump, deflate);
  const series = [{ age: retirementAge, avd: lumpNet / deflate, etf: 0 }];
  let avdSum = lumpNet / deflate;
  let etfSum = 0;
  const planSums = { avd: 0, etf: 0 };
  const gross = { avd: 0, etf: 0 };

  for (let i = 0; retirementAge + i < CHART_END_AGE; i++) {
    const level = (1 + inflation) ** (retirementYear + i - 2026);
    const avdGross = lifelong || i < planYears ? avdYearly : 0;
    const avdNet = avdGross - extraTax(avdGross, level);
    const etfNet = etfPayments[i]?.net ?? 0;
    avdSum += avdNet / level;
    etfSum += etfNet / level;
    if (i < planYears) {
      planSums.avd += avdNet / level;
      planSums.etf += etfNet / level;
      gross.avd += avdGross / level;
      gross.etf += (etfPayments[i]?.gross ?? 0) / level;
    }
    series.push({ age: retirementAge + i + 1, avd: avdSum, etf: etfSum });
  }

  const paidReal = etfContributions
    .reduce((sum, amount, i) => sum + amount / (1 + inflation) ** (i + 1), 0);

  return {
    startAge,
    years,
    retirementYear,
    salary,
    pension: {
      points: pension.points,
      grossMonthly: pension.grossYearly / 12,
      netMonthly: pensionNet / 12,
    },
    sums,
    firstYear,
    monthlyGross: { avd: gross.avd / planYears / 12, etf: gross.etf / planYears / 12 },
    paidReal,
    capital: { avd: capital / deflate, etf: etf.value / deflate },
    monthlyExtra: { avd: planSums.avd / planYears / 12, etf: planSums.etf / planYears / 12 },
    lumpNet: lumpNet / deflate,
    taxRate: {
      avd: 1 - planSums.avd / gross.avd,
      etf: 1 - planSums.etf / gross.etf,
    },
    series,
    breakEvenAge: ageReaching(series, paidReal),
    avdBeatsEtfAge: crossing(series),
    planEndAge: retirementAge + planYears,
  };
}

function ageReaching(series, target) {
  for (let i = 0; i < series.length; i++) {
    if (series[i].avd >= target) {
      if (i === 0) return series[0].age;
      const before = series[i - 1];
      return before.age + (target - before.avd) / (series[i].avd - before.avd);
    }
  }
  return null;
}

function crossing(series) {
  const found = series.slice(1).find((point) => point.avd > point.etf);
  return found ? found.age : null;
}
