const KEY = 'altersvorsorge-rechner-tour';
export const MAX_SAVED = 3;

const choiceDefaults = {
  monthly: 30,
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
  step: 0,
  liveUntil: 85,
  person: {
    birthYear: 1990,
    netMonthly: 2800,
    careerStartYear: '',
    hasChildren: '',
    married: 'false',
    children: '',
    childUntilAge: 18,
    inflation: 2,
  },
  choice: { ...choiceDefaults },
  saved: [],
});

export function load() {
  const base = defaults();
  try {
    const stored = JSON.parse(localStorage.getItem(KEY));
    if (!stored) return base;
    return {
      ...base,
      ...stored,
      person: { ...base.person, ...stored.person },
      choice: { ...base.choice, ...stored.choice },
      saved: (stored.saved ?? []).slice(0, MAX_SAVED).map((v) => ({ ...choiceDefaults, ...v })),
    };
  } catch {
    return base;
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage can be blocked; the calculator works without it
  }
}

const within = (value, low, high) => Math.min(high, Math.max(low, Number(value) || low));

export function toInput(person, choice) {
  return {
    birthYear: within(person.birthYear, 1958, 2009),
    netMonthly: within(person.netMonthly, 500, 15000),
    careerStartAge: within(
      person.careerStartYear ? Number(person.careerStartYear) - Number(person.birthYear) : 22, 15, 45),
    married: person.married === 'true',
    childBirthYears: String(person.hasChildren === 'yes' ? person.children : '').split(/\D+/).map(Number)
      .filter((year) => year >= 1995 && year <= 2060),
    childUntilAge: within(person.childUntilAge, 18, 25),
    inflation: within(person.inflation, 0, 8) / 100,
    monthly: within(choice.monthly, 10, 150),
    retirementAge: within(choice.retirementAge, 65, 70),
    payoutMode: choice.payoutMode,
    planEndAge: within(choice.planEndAge, 85, 100),
    lumpShare: within(choice.lumpShare, 0, 30) / 100,
    returnRate: within(choice.returnRate, 0, 12) / 100,
    payoutReturnRate: within(choice.payoutReturnRate, 0, 10) / 100,
    avdCost: within(choice.avdCost, 0, 3) / 100,
    etfCost: within(choice.etfCost, 0, 3) / 100,
    annuityFactor: within(choice.annuityFactor, 15, 60),
  };
}
