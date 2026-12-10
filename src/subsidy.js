import { SUBSIDY } from './rules.js';
import { totalIncomeTax } from './tax.js';

export function yearlySubsidy({ own, eligibleChildren = 0, ageAtYearStart, bonusUsed = true }) {
  if (own < SUBSIDY.minimumOwn) return { basic: 0, children: 0, bonus: 0, total: 0 };
  const basic = Math.min(own, SUBSIDY.tier1Limit) * SUBSIDY.tier1Rate
    + Math.max(0, Math.min(own, SUBSIDY.tier2Limit) - SUBSIDY.tier1Limit) * SUBSIDY.tier2Rate;
  const children = eligibleChildren * Math.min(own, SUBSIDY.childMax);
  const bonus = !bonusUsed && ageAtYearStart < SUBSIDY.youngBonusAge ? SUBSIDY.youngBonus : 0;
  return { basic, children, bonus, total: basic + children + bonus };
}

export function taxRefund({ own, subsidy, taxable, married }) {
  if (own < SUBSIDY.minimumOwn) return 0;
  const deduction = Math.min(own, SUBSIDY.tier2Limit) + subsidy;
  const saving = totalIncomeTax(taxable, married) - totalIncomeTax(taxable - deduction, married);
  return Math.max(0, saving - subsidy);
}
