const KEY = 'altersvorsorge-rechner';
export const MAX_VARIANTS = 4;

export const defaultVariant = {
  monthly: 150,
  retirementAge: 67,
  payoutMode: 'plan',
  planEndAge: 85,
  lumpShare: 0,
  returnRate: 6,
  payoutReturnRate: 4,
  avdCost: 1,
  etfCost: 0.2,
  annuityFactor: 30,
};

const defaults = () => ({
  person: {
    birthYear: 1990,
    netMonthly: 2800,
    careerStartAge: 22,
    married: 'false',
    children: '',
    childUntilAge: 18,
    inflation: 2,
  },
  variants: [
    { id: 1, ...defaultVariant },
    { id: 2, ...defaultVariant, monthly: 30 },
  ],
});

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.variants?.length) {
      return {
        person: { ...defaults().person, ...saved.person },
        variants: saved.variants.slice(0, MAX_VARIANTS).map((v) => ({ ...defaultVariant, ...v })),
      };
    }
  } catch {
    return defaults();
  }
  return defaults();
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage can be blocked; the calculator works without it
  }
}

const within = (value, low, high) => Math.min(high, Math.max(low, Number(value) || low));

export function toInput(person, variant) {
  return {
    birthYear: within(person.birthYear, 1958, 2009),
    netMonthly: within(person.netMonthly, 500, 15000),
    careerStartAge: within(person.careerStartAge, 15, 45),
    married: person.married === 'true',
    childBirthYears: String(person.children).split(/\D+/).map(Number)
      .filter((year) => year >= 1995 && year <= 2060),
    childUntilAge: within(person.childUntilAge, 18, 25),
    inflation: within(person.inflation, 0, 8) / 100,
    monthly: within(variant.monthly, 10, 150),
    retirementAge: within(variant.retirementAge, 65, 70),
    payoutMode: variant.payoutMode,
    planEndAge: within(variant.planEndAge, 85, 100),
    lumpShare: within(variant.lumpShare, 0, 30) / 100,
    returnRate: within(variant.returnRate, 0, 12) / 100,
    payoutReturnRate: within(variant.payoutReturnRate, 0, 10) / 100,
    avdCost: within(variant.avdCost, 0, 3) / 100,
    etfCost: within(variant.etfCost, 0, 3) / 100,
    annuityFactor: within(variant.annuityFactor, 15, 60),
  };
}
