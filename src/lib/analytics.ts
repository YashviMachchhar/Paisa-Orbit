import {
  BalanceReconciliation,
  CategoryBreakdownItem,
  CategoryName,
  MerchantStat,
  MonthlyTrendPoint,
  RecurringPayment,
  StatementSummary,
  Transaction,
  UnusualSpend,
} from "./types";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  const idx = Number(m) - 1;
  return `${MONTH_NAMES[idx] ?? m} '${y.slice(-2)}`;
}

export function computeStatementSummary(transactions: Transaction[]): StatementSummary {
  if (transactions.length === 0) {
    return {
      totalIncome: 0,
      totalExpenses: 0,
      totalInvestments: 0,
      netSavings: 0,
      savingsRatePct: 0,
      monthCount: 0,
      monthlyAverageIncome: 0,
      monthlyAverageExpenses: 0,
      monthlyAverageInvestments: 0,
      monthlyTrend: [],
      categoryBreakdown: [],
      topMerchants: [],
      recurringPayments: [],
      unusualSpends: [],
      reconciliation: {
        hasBalanceColumn: false,
        openingBalance: 0,
        closingBalance: 0,
        totalCredits: 0,
        totalDebits: 0,
        computedClosing: 0,
        discrepancy: 0,
        isMatched: true,
        rowMismatchCount: 0,
      },
      unknownCount: 0,
    };
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  let totalInvestments = 0;
  let unknownCount = 0;

  const monthlyMap = new Map<
    string,
    { income: number; expenses: number; investments: number }
  >();
  const categoryMap = new Map<CategoryName, { amount: number; count: number }>();
  const merchantMap = new Map<
    string,
    { amount: number; count: number; category: CategoryName }
  >();
  const recurringMap = new Map<
    string,
    {
      merchant: string;
      category: CategoryName;
      amounts: number[];
      months: Set<string>;
      lastDate: string;
    }
  >();
  const expenseItems: Transaction[] = [];

  for (const tx of transactions) {
    const monthKey = tx.dateISO.slice(0, 7);
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, { income: 0, expenses: 0, investments: 0 });
    }
    const mEntry = monthlyMap.get(monthKey)!;

    if (tx.category === "Other") {
      unknownCount += 1;
    }

    if (tx.credit > 0 && tx.category !== "Self-Transfer") {
      totalIncome += tx.credit;
      mEntry.income += tx.credit;
    }

    if (tx.debit > 0) {
      if (tx.isInvestment || tx.category === "Investments & SIP") {
        totalInvestments += tx.debit;
        mEntry.investments += tx.debit;
      } else if (!tx.isExcludedExpense && tx.category !== "Self-Transfer" && tx.category !== "Credit Card Bill") {
        totalExpenses += tx.debit;
        mEntry.expenses += tx.debit;
        expenseItems.push(tx);

        const catEntry = categoryMap.get(tx.category) ?? { amount: 0, count: 0 };
        catEntry.amount += tx.debit;
        catEntry.count += 1;
        categoryMap.set(tx.category, catEntry);

        const merchEntry = merchantMap.get(tx.merchant) ?? {
          amount: 0,
          count: 0,
          category: tx.category,
        };
        merchEntry.amount += tx.debit;
        merchEntry.count += 1;
        merchantMap.set(tx.merchant, merchEntry);

        const recKey = `${tx.merchant}::${tx.category}`;
        const recEntry = recurringMap.get(recKey) ?? {
          merchant: tx.merchant,
          category: tx.category,
          amounts: [],
          months: new Set<string>(),
          lastDate: tx.displayDate,
        };
        recEntry.amounts.push(tx.debit);
        recEntry.months.add(monthKey);
        if (tx.dateISO > recEntry.lastDate) {
          recEntry.lastDate = tx.displayDate;
        }
        recurringMap.set(recKey, recEntry);
      }
    }
  }

  const monthKeys = Array.from(monthlyMap.keys()).sort();
  const monthCount = Math.max(1, monthKeys.length);

  const monthlyTrend: MonthlyTrendPoint[] = monthKeys.map((key) => {
    const entry = monthlyMap.get(key)!;
    return {
      monthKey: key,
      label: formatMonthLabel(key),
      income: Math.round(entry.income),
      expenses: Math.round(entry.expenses),
      investments: Math.round(entry.investments),
      savings: Math.round(entry.income - entry.expenses),
    };
  });

  const netSavings = totalIncome - totalExpenses;
  const savingsRatePct =
    totalIncome > 0 ? Math.max(-100, Math.min(100, (netSavings / totalIncome) * 100)) : 0;

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      amount: Math.round(data.amount),
      sharePct: totalExpenses > 0 ? (data.amount / totalExpenses) * 100 : 0,
      count: data.count,
      monthlyAverage: Math.round(data.amount / monthCount),
    }))
    .sort((a, b) => b.amount - a.amount);

  const topMerchants: MerchantStat[] = Array.from(merchantMap.entries())
    .map(([merchant, data]) => ({
      merchant,
      amount: Math.round(data.amount),
      count: data.count,
      category: data.category,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);

  const recurringPayments: RecurringPayment[] = [];
  for (const entry of recurringMap.values()) {
    const avg =
      entry.amounts.reduce((acc, v) => acc + v, 0) / entry.amounts.length;
    const isConsistent = entry.amounts.every(
      (amt) => Math.abs(amt - avg) <= Math.max(150, avg * 0.2),
    );
    if (
      (entry.category === "Subscriptions" && entry.amounts.length >= 1) ||
      (entry.months.size >= 2 && isConsistent)
    ) {
      recurringPayments.push({
        merchant: entry.merchant,
        category: entry.category,
        averageAmount: Math.round(avg),
        occurrences: entry.amounts.length,
        lastDate: entry.lastDate,
        monthsActive: entry.months.size,
      });
    }
  }
  recurringPayments.sort((a, b) => b.averageAmount - a.averageAmount);

  // Detect unusual spends via median & IQR/std deviation
  const unusualSpends: UnusualSpend[] = [];
  if (expenseItems.length >= 5) {
    const nonRent = expenseItems.filter((tx) => tx.category !== "Rent & Housing");
    const sample = nonRent.length >= 4 ? nonRent : expenseItems;
    const sortedAmts = sample.map((t) => t.debit).sort((a, b) => a - b);
    const median = sortedAmts[Math.floor(sortedAmts.length / 2)] || 1;
    const mean = sortedAmts.reduce((a, b) => a + b, 0) / sortedAmts.length;
    const variance =
      sortedAmts.reduce((acc, v) => acc + (v - mean) ** 2, 0) / sortedAmts.length;
    const stdDev = Math.sqrt(variance);
    const threshold = Math.max(mean + 2 * stdDev, median * 4, 8000);

    for (const tx of sample) {
      if (tx.debit >= threshold) {
        unusualSpends.push({
          id: tx.id,
          displayDate: tx.displayDate,
          merchant: tx.merchant,
          description: tx.description,
          amount: Math.round(tx.debit),
          category: tx.category,
          ratioToMedian: median > 0 ? Number((tx.debit / median).toFixed(1)) : 1,
        });
      }
    }
    unusualSpends.sort((a, b) => b.amount - a.amount);
  }

  // Reconcile opening + credits - debits vs closing balance
  const reconciliation = computeReconciliation(transactions);

  return {
    totalIncome: Math.round(totalIncome),
    totalExpenses: Math.round(totalExpenses),
    totalInvestments: Math.round(totalInvestments),
    netSavings: Math.round(netSavings),
    savingsRatePct,
    monthCount,
    monthlyAverageIncome: Math.round(totalIncome / monthCount),
    monthlyAverageExpenses: Math.round(totalExpenses / monthCount),
    monthlyAverageInvestments: Math.round(totalInvestments / monthCount),
    monthlyTrend,
    categoryBreakdown,
    topMerchants,
    recurringPayments: recurringPayments.slice(0, 10),
    unusualSpends: unusualSpends.slice(0, 6),
    reconciliation,
    unknownCount,
  };
}

function computeReconciliation(transactions: Transaction[]): BalanceReconciliation {
  const withBalance = transactions.filter(
    (tx) => tx.balance !== null && Number.isFinite(tx.balance),
  );

  if (withBalance.length === 0) {
    const totalCredits = transactions.reduce((s, t) => s + t.credit, 0);
    const totalDebits = transactions.reduce((s, t) => s + t.debit, 0);
    return {
      hasBalanceColumn: false,
      openingBalance: 0,
      closingBalance: 0,
      totalCredits: Math.round(totalCredits),
      totalDebits: Math.round(totalDebits),
      computedClosing: 0,
      discrepancy: 0,
      isMatched: true,
      rowMismatchCount: 0,
    };
  }

  // Assume chronological order as sorted by date or statement order.
  // Check whether rows are ascending or descending by checking balance continuity.
  const ordered = [...transactions];
  const first = ordered[0];
  const last = ordered[ordered.length - 1];

  const firstBal = first.balance ?? 0;
  const lastBal = last.balance ?? 0;

  // Test ascending order vs descending order if two rows have balances
  let forwardScore = 0;
  let reverseScore = 0;
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const curr = ordered[i];
    if (prev.balance !== null && curr.balance !== null) {
      if (Math.abs(prev.balance + curr.credit - curr.debit - curr.balance) < 1.5) {
        forwardScore += 1;
      }
      if (Math.abs(curr.balance + prev.credit - prev.debit - prev.balance) < 1.5) {
        reverseScore += 1;
      }
    }
  }

  const chronological = reverseScore > forwardScore ? [...ordered].reverse() : ordered;
  const chronoFirst = chronological[0];
  const chronoLast = chronological[chronological.length - 1];

  const firstKnownBal = chronoFirst.balance ?? firstBal;
  const closingBalance = chronoLast.balance ?? lastBal;

  // Infer opening balance prior to first transaction
  const openingBalance = firstKnownBal + chronoFirst.debit - chronoFirst.credit;
  const totalCredits = chronological.reduce((s, t) => s + t.credit, 0);
  const totalDebits = chronological.reduce((s, t) => s + t.debit, 0);
  const computedClosing = openingBalance + totalCredits - totalDebits;
  const discrepancy = computedClosing - closingBalance;

  let rowMismatchCount = 0;
  for (let i = 1; i < chronological.length; i++) {
    const prev = chronological[i - 1];
    const curr = chronological[i];
    if (prev.balance !== null && curr.balance !== null) {
      const expected = prev.balance + curr.credit - curr.debit;
      if (Math.abs(expected - curr.balance) > 1.5) {
        rowMismatchCount += 1;
      }
    }
  }

  return {
    hasBalanceColumn: true,
    openingBalance: Math.round(openingBalance),
    closingBalance: Math.round(closingBalance),
    totalCredits: Math.round(totalCredits),
    totalDebits: Math.round(totalDebits),
    computedClosing: Math.round(computedClosing),
    discrepancy: Math.round(discrepancy),
    isMatched: Math.abs(discrepancy) <= 2 && rowMismatchCount === 0,
    rowMismatchCount,
  };
}
