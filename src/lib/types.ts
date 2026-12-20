export const CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Rent & Housing",
  "Utilities & Bills",
  "Transport & Fuel",
  "Shopping",
  "Health & Medical",
  "Subscriptions",
  "Travel",
  "Education",
  "Entertainment",
  "Salary & Income",
  "Investments & SIP",
  "Self-Transfer",
  "Credit Card Bill",
  "Other",
] as const;

export type CategoryName = (typeof CATEGORIES)[number];

export interface Transaction {
  id: string;
  dateISO: string;
  displayDate: string;
  description: string;
  merchant: string;
  debit: number;
  credit: number;
  balance: number | null;
  category: CategoryName;
  source: "rule" | "gemini" | "manual";
  isExcludedExpense: boolean;
  isInvestment: boolean;
}

export interface ColumnMapping {
  headerRowIndex: number;
  dateCol: number;
  descriptionCol: number;
  debitCol: number;
  creditCol: number;
  amountCol: number;
  typeCol: number;
  balanceCol: number;
}

export interface ParsedRawTable {
  fileName: string;
  fileType: "csv" | "xlsx" | "pdf";
  headers: string[];
  rows: string[][];
  suggestedMapping: ColumnMapping;
  needsPassword?: boolean;
  passwordError?: string;
  errorMessage?: string;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
  investments: number;
  savings: number;
}

export interface CategoryBreakdownItem {
  category: CategoryName;
  amount: number;
  sharePct: number;
  count: number;
  monthlyAverage: number;
}

export interface MerchantStat {
  merchant: string;
  amount: number;
  count: number;
  category: CategoryName;
}

export interface RecurringPayment {
  merchant: string;
  category: CategoryName;
  averageAmount: number;
  occurrences: number;
  lastDate: string;
  monthsActive: number;
}

export interface UnusualSpend {
  id: string;
  displayDate: string;
  merchant: string;
  description: string;
  amount: number;
  category: CategoryName;
  ratioToMedian: number;
}

export interface BalanceReconciliation {
  hasBalanceColumn: boolean;
  openingBalance: number;
  closingBalance: number;
  totalCredits: number;
  totalDebits: number;
  computedClosing: number;
  discrepancy: number;
  isMatched: boolean;
  rowMismatchCount: number;
}

export interface StatementSummary {
  totalIncome: number;
  totalExpenses: number;
  totalInvestments: number;
  netSavings: number;
  savingsRatePct: number;
  monthCount: number;
  monthlyAverageIncome: number;
  monthlyAverageExpenses: number;
  monthlyAverageInvestments: number;
  monthlyTrend: MonthlyTrendPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  topMerchants: MerchantStat[];
  recurringPayments: RecurringPayment[];
  unusualSpends: UnusualSpend[];
  reconciliation: BalanceReconciliation;
  unknownCount: number;
}

export interface FireInputs {
  currentAge: number;
  targetAge: number;
  monthlyExpenses: number;
  monthlyInvestment: number;
  currentCorpus: number;
  expectedReturnPct: number;
  inflationPct: number;
  withdrawalRatePct: number;
  partTimeIncome: number;
}

export interface FireProjectionPoint {
  year: number;
  age: number;
  corpus: number;
  leanTarget: number;
  fireTarget: number;
  fatTarget: number;
  totalContributed: number;
}

export interface FireResult {
  realReturnPct: number;
  fireNumber: number;
  leanFireNumber: number;
  fatFireNumber: number;
  coastFireNumber: number;
  baristaFireNumber: number;
  yearsToFire: number | null;
  monthsToFire: number | null;
  fireAge: number | null;
  reachable: boolean;
  alreadyReached: boolean;
  projection: FireProjectionPoint[];
  negativeRealReturn: boolean;
}
