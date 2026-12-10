import { CAPITAL_TAX } from './rules.js';

const afterExemption = (gain) => gain * (1 - CAPITAL_TAX.partialExemption);
const capitalTax = (taxableGain) =>
  Math.max(0, taxableGain - CAPITAL_TAX.saverAllowance) * CAPITAL_TAX.rate;

export function accumulateEtf(contributions, rate) {
  let value = 0;
  let basis = 0;
  let taxPaid = 0;
  for (const amount of contributions) {
    const start = value;
    value = value * (1 + rate) + amount * (1 + rate / 2);
    basis += amount;
    const gain = Math.max(0, value - start - amount);
    const advance = Math.min(start * CAPITAL_TAX.baseInterest * CAPITAL_TAX.advanceShare, gain);
    const tax = capitalTax(afterExemption(advance));
    value -= tax;
    taxPaid += tax;
    basis += advance;
  }
  return { value, basis, taxPaid };
}

export function annuity(capital, rate, years) {
  if (years <= 0) return capital;
  if (rate === 0) return capital / years;
  return capital * rate / (1 - (1 + rate) ** -years) / (1 + rate);
}

export function withdrawEtf({ value, basis }, rate, years) {
  const payment = annuity(value, rate, years);
  const result = [];
  let rest = value;
  let restBasis = basis;
  for (let i = 0; i < years; i++) {
    const share = rest > 0 ? Math.min(1, payment / rest) : 0;
    const usedBasis = restBasis * share;
    const gain = Math.max(0, payment - usedBasis);
    result.push({ gross: payment, net: payment - capitalTax(afterExemption(gain)) });
    restBasis -= usedBasis;
    rest = (rest - payment) * (1 + rate);
  }
  return result;
}
