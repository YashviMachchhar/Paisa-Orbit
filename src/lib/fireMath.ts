import { FireInputs, FireProjectionPoint, FireResult } from "./types";

const MAX_SIMULATION_YEARS = 60;
const MAX_SIMULATION_MONTHS = MAX_SIMULATION_YEARS * 12;

function sanitizeFinite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export function calculateFire(rawInputs: FireInputs): FireResult {
  const currentAge = Math.max(18, Math.min(85, sanitizeFinite(rawInputs.currentAge, 28)));
  const targetAge = Math.max(currentAge, Math.min(95, sanitizeFinite(rawInputs.targetAge, 45)));
  const monthlyExpenses = Math.max(0, sanitizeFinite(rawInputs.monthlyExpenses, 50000));
  const monthlyInvestment = Math.max(-1e8, sanitizeFinite(rawInputs.monthlyInvestment, 0));
  const currentCorpus = Math.max(0, sanitizeFinite(rawInputs.currentCorpus, 0));
  const expectedReturnPct = Math.max(-50, Math.min(50, sanitizeFinite(rawInputs.expectedReturnPct, 12)));
  const inflationPct = Math.max(-20, Math.min(40, sanitizeFinite(rawInputs.inflationPct, 6)));
  const withdrawalRatePct = Math.max(0.5, Math.min(15, sanitizeFinite(rawInputs.withdrawalRatePct, 3.5)));
  const partTimeIncome = Math.max(0, sanitizeFinite(rawInputs.partTimeIncome, 0));

  const r = expectedReturnPct / 100;
  const inf = inflationPct / 100;
  const realReturnDecimal = (1 + r) / (1 + inf) - 1;
  const realReturnPct = realReturnDecimal * 100;
  const negativeRealReturn = realReturnDecimal <= 0;

  const wr = withdrawalRatePct / 100;
  const annualExpenses = monthlyExpenses * 12;
  const fireNumber = annualExpenses / wr;
  const leanFireNumber = (annualExpenses * 0.7) / wr;
  const fatFireNumber = (annualExpenses * 1.5) / wr;

  const yearsToTarget = Math.max(0, targetAge - currentAge);
  const safeRealFactor = Math.max(0.05, 1 + realReturnDecimal);
  const coastFireNumber =
    yearsToTarget === 0
      ? fireNumber
      : fireNumber / Math.pow(safeRealFactor, yearsToTarget);

  const baristaAnnualNeed = Math.max(0, (monthlyExpenses - partTimeIncome) * 12);
  const baristaFireNumber = baristaAnnualNeed / wr;

  const monthlyRealRate = Math.pow(Math.max(0.01, 1 + realReturnDecimal), 1 / 12) - 1;

  const alreadyReached = currentCorpus >= fireNumber;
  let monthsToFire: number | null = alreadyReached ? 0 : null;
  let corpus = currentCorpus;
  let totalContributed = currentCorpus;

  const yearlySnapshots: FireProjectionPoint[] = [
    {
      year: 0,
      age: currentAge,
      corpus: Math.round(corpus),
      leanTarget: Math.round(leanFireNumber),
      fireTarget: Math.round(fireNumber),
      fatTarget: Math.round(fatFireNumber),
      totalContributed: Math.round(totalContributed),
    },
  ];

  for (let month = 1; month <= MAX_SIMULATION_MONTHS; month++) {
    corpus = Math.max(0, corpus * (1 + monthlyRealRate) + monthlyInvestment);
    totalContributed = Math.max(0, totalContributed + monthlyInvestment);

    if (monthsToFire === null && corpus >= fireNumber) {
      monthsToFire = month;
    }

    if (month % 12 === 0) {
      const year = month / 12;
      yearlySnapshots.push({
        year,
        age: Math.round((currentAge + year) * 10) / 10,
        corpus: Math.round(corpus),
        leanTarget: Math.round(leanFireNumber),
        fireTarget: Math.round(fireNumber),
        fatTarget: Math.round(fatFireNumber),
        totalContributed: Math.round(totalContributed),
      });
    }
  }

  const reachable = monthsToFire !== null;
  const yearsToFire =
    monthsToFire !== null ? Math.round((monthsToFire / 12) * 10) / 10 : null;
  const fireAge =
    yearsToFire !== null ? Math.round((currentAge + yearsToFire) * 10) / 10 : null;

  // Trim chart horizon cleanly so it's readable while preserving at least targetAge or fireYear + 4
  const maxChartYear = reachable
    ? Math.min(
        MAX_SIMULATION_YEARS,
        Math.max(15, Math.ceil((monthsToFire ?? 0) / 12) + 5, yearsToTarget + 3),
      )
    : Math.min(MAX_SIMULATION_YEARS, Math.max(30, yearsToTarget + 5));

  const projection = yearlySnapshots.filter((pt) => pt.year <= maxChartYear);

  return {
    realReturnPct,
    fireNumber: Math.round(fireNumber),
    leanFireNumber: Math.round(leanFireNumber),
    fatFireNumber: Math.round(fatFireNumber),
    coastFireNumber: Math.round(coastFireNumber),
    baristaFireNumber: Math.round(baristaFireNumber),
    yearsToFire,
    monthsToFire,
    fireAge,
    reachable,
    alreadyReached,
    projection,
    negativeRealReturn,
  };
}

export interface OneChangeImpact {
  baselineMonths: number | null;
  newMonths: number | null;
  monthsSaved: number | null;
  newFireNumber: number;
  newYearsToFire: number | null;
  becameReachable: boolean;
}

export function simulateOneChangeCut(
  inputs: FireInputs,
  monthlyCutAmount: number,
): OneChangeImpact {
  const cut = Math.max(0, Math.min(inputs.monthlyExpenses, monthlyCutAmount));
  const baseResult = calculateFire(inputs);
  const modifiedResult = calculateFire({
    ...inputs,
    monthlyExpenses: Math.max(0, inputs.monthlyExpenses - cut),
    monthlyInvestment: inputs.monthlyInvestment + cut,
  });

  let monthsSaved: number | null = null;
  if (baseResult.monthsToFire !== null && modifiedResult.monthsToFire !== null) {
    monthsSaved = Math.max(0, baseResult.monthsToFire - modifiedResult.monthsToFire);
  }

  return {
    baselineMonths: baseResult.monthsToFire,
    newMonths: modifiedResult.monthsToFire,
    monthsSaved,
    newFireNumber: modifiedResult.fireNumber,
    newYearsToFire: modifiedResult.yearsToFire,
    becameReachable: !baseResult.reachable && modifiedResult.reachable,
  };
}
