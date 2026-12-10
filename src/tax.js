import { SOCIAL } from './rules.js';

export function incomeTax(taxable, married = false) {
  if (married) return 2 * baseTax(taxable / 2);
  return baseTax(taxable);
}

function baseTax(taxable) {
  const x = Math.floor(Math.max(0, taxable));
  if (x <= 12348) return 0;
  if (x <= 17799) {
    const y = (x - 12348) / 10000;
    return Math.floor((914.51 * y + 1400) * y);
  }
  if (x <= 69878) {
    const z = (x - 17799) / 10000;
    return Math.floor((173.1 * z + 2397) * z + 1034.87);
  }
  if (x <= 277825) return Math.floor(0.42 * x - 11135.63);
  return Math.floor(0.45 * x - 19470.38);
}

export function withSolidarity(tax, married = false) {
  const threshold = married ? 40700 : 20350;
  if (tax <= threshold) return tax;
  return tax + Math.min(0.055 * tax, 0.119 * (tax - threshold));
}

export function totalIncomeTax(taxable, married) {
  return withSolidarity(incomeTax(taxable, married), married);
}

export function salaryFromGross(gross, { married = false, childless = true } = {}) {
  const pensionBase = Math.min(gross, SOCIAL.pensionCeiling);
  const healthBase = Math.min(gross, SOCIAL.healthCeiling);
  const careRate = SOCIAL.careRate + (childless ? SOCIAL.childlessSurcharge : 0);
  const pension = pensionBase * SOCIAL.pensionRate;
  const social = pension
    + pensionBase * SOCIAL.unemploymentRate
    + healthBase * (SOCIAL.healthRate + careRate);
  const taxable = Math.max(0, gross - pension
    - healthBase * (SOCIAL.healthRateDeductible + careRate) - 1230 - 36);
  return { gross, taxable, net: gross - social - totalIncomeTax(taxable, married) };
}

export function salaryFromNet(net, options) {
  let low = 0;
  let high = 1_000_000;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (salaryFromGross(mid, options).net < net) low = mid;
    else high = mid;
  }
  return salaryFromGross(high, options);
}
