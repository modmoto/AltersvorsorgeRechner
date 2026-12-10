import { SOCIAL } from './rules.js';

export function pensionTaxableShare(retirementYear) {
  if (retirementYear >= 2058) return 1;
  return Math.min(1, 0.84 + (retirementYear - 2026) * 0.005);
}

export function statutoryPension({ gross, workYears, retirementAge, retirementYear, childless }) {
  const points = Math.min(gross, SOCIAL.pensionCeiling) / SOCIAL.averageSalary * workYears;
  const early = Math.max(0, 67 - retirementAge);
  const late = Math.max(0, retirementAge - 67);
  const accessFactor = 1 - early * 0.036 + late * 0.06;
  const yearly = points * accessFactor * SOCIAL.pensionValue * 12;
  const careRate = SOCIAL.pensionerCareRate + (childless ? SOCIAL.childlessSurcharge : 0);
  const social = yearly * (SOCIAL.healthRate + careRate);
  const taxable = Math.max(0, yearly * pensionTaxableShare(retirementYear) - social - 102 - 36);
  return { points, grossYearly: yearly, social, taxable };
}
