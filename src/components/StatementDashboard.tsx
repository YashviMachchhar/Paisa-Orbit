import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Gauge,
  PieChart as PieChartIcon,
  Repeat,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getCategoryIcon } from "../lib/categoryIcons";
import { formatINR } from "../lib/indianFormat";
import { StatementSummary } from "../lib/types";
import { ThemeMode } from "./CompoundHorizonBackground";

interface StatementDashboardProps {
  summary: StatementSummary;
  onCategoriseWithAi: () => Promise<void>;
  isAiCategorising: boolean;
  aiStatusMessage: string | null;
  aiError: string | null;
  onJumpToFire: () => void;
  theme: ThemeMode;
}

const LIGHT_DONUT_COLORS = [
  "#58111A",
  "#62929E",
  "#393A10",
  "#A6445D",
  "#142F40",
  "#6E1E1B",
  "#8A6B4E",
  "#4A7682",
];

const DARK_DONUT_COLORS = [
  "#A6445D",
  "#62929E",
  "#E7DECD",
  "#B8AC99",
  "#7FAAB5",
  "#8E3349",
  "#C7B49B",
  "#4D7A85",
];

export function StatementDashboard({
  summary,
  onCategoriseWithAi,
  isAiCategorising,
  aiStatusMessage,
  aiError,
  onJumpToFire,
  theme,
}: StatementDashboardProps) {
  const [aiConsentChecked, setAiConsentChecked] = useState(false);

  const isLight = theme === "light";
  const donutColors = isLight ? LIGHT_DONUT_COLORS : DARK_DONUT_COLORS;
  const chartColors = {
    income: isLight ? "#393A10" : "#E7DECD",
    expenses: isLight ? "#6E1E1B" : "#A6445D",
    investments: isLight ? "#62929E" : "#62929E",
    axis: isLight ? "#2A1E17" : "#E7DECD",
    grid: isLight ? "rgba(42, 30, 23, 0.1)" : "rgba(231, 222, 205, 0.1)",
    tooltipBg: isLight ? "#FAF6F0" : "#241A16",
    tooltipBorder: isLight ? "#D2C4AE" : "rgba(231, 222, 205, 0.22)",
    tooltipText: isLight ? "#2A1E17" : "#E7DECD",
    pieStroke: isLight ? "#FAF6F0" : "#18110E",
  };

  const savingsStatusLabel =
    summary.totalIncome === 0
      ? "Zero income"
      : summary.savingsRatePct < 0
        ? "Negative"
        : summary.savingsRatePct >= 35
          ? "High velocity"
          : "Surplus";

  const donutData = summary.categoryBreakdown.slice(0, 7);
  if (summary.categoryBreakdown.length > 7) {
    const restSum = summary.categoryBreakdown
      .slice(7)
      .reduce((acc, c) => acc + c.amount, 0);
    donutData.push({
      category: "Other",
      amount: restSum,
      sharePct:
        summary.totalExpenses > 0 ? (restSum / summary.totalExpenses) * 100 : 0,
      count: summary.categoryBreakdown
        .slice(7)
        .reduce((a, c) => a + c.count, 0),
      monthlyAverage: Math.round(restSum / Math.max(1, summary.monthCount)),
    });
  }

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="monsoon-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#2A1E17]/70 dark:text-[#B8AC99]">
            <span className="inline-flex items-center gap-1.5">
              <ArrowDownLeft className="w-4 h-4 text-[#393A10] dark:text-[#E7DECD]" />
              <span>Total Income</span>
            </span>
            <span>{summary.monthCount} mo</span>
          </div>
          <p className="text-2xl font-bold text-[#142F40] dark:text-[#E7DECD] font-num tabular-nums privacy-amount">
            {formatINR(summary.totalIncome)}
          </p>
          <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
            <span className="privacy-amount">
              {formatINR(summary.monthlyAverageIncome)}
            </span>{" "}
            / mo avg
          </p>
        </div>

        <div className="monsoon-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#2A1E17]/70 dark:text-[#B8AC99]">
            <span className="inline-flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#6E1E1B] dark:text-[#A6445D]" />
              <span>True Expenses</span>
            </span>
            <span>Net of CC/Self</span>
          </div>
          <p className="text-2xl font-bold text-[#6E1E1B] dark:text-[#E07A86] font-num tabular-nums privacy-amount">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
            <span className="privacy-amount">
              {formatINR(summary.monthlyAverageExpenses)}
            </span>{" "}
            / mo avg
          </p>
        </div>

        <div className="monsoon-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#2A1E17]/70 dark:text-[#B8AC99]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#62929E]" />
              <span>Investments &amp; SIP</span>
            </span>
            <span>Savings</span>
          </div>
          <p className="text-2xl font-bold text-[#62929E] font-num tabular-nums privacy-amount">
            {formatINR(summary.totalInvestments)}
          </p>
          <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
            <span className="privacy-amount">
              {formatINR(summary.monthlyAverageInvestments)}
            </span>{" "}
            / mo avg
          </p>
        </div>

        <div className="monsoon-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#2A1E17]/70 dark:text-[#B8AC99]">
            <span className="inline-flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-[#393A10] dark:text-[#E7DECD]" />
              <span>Savings Rate</span>
            </span>
            <span>{savingsStatusLabel}</span>
          </div>
          <p
            className={`text-2xl font-bold font-num tabular-nums ${
              summary.savingsRatePct >= 20
                ? "text-[#393A10] dark:text-[#E7DECD]"
                : summary.savingsRatePct < 0
                  ? "text-[#6E1E1B] dark:text-[#E07A86]"
                  : "text-[#A6445D]"
            }`}
          >
            {summary.savingsRatePct.toFixed(1)}%
          </p>
          <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
            Surplus{" "}
            <span className="privacy-amount">
              {formatINR(summary.netSavings)}
            </span>
          </p>
        </div>
      </div>

      {/* Reconciliation & Optional AI Categorisation Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className={`monsoon-card rounded-2xl p-5 flex items-start gap-3.5 ${
            summary.reconciliation.hasBalanceColumn &&
            !summary.reconciliation.isMatched
              ? "monsoon-card-coral"
              : ""
          }`}
        >
          {summary.reconciliation.hasBalanceColumn ? (
            summary.reconciliation.isMatched ? (
              <CheckCircle2 className="w-5 h-5 text-[#393A10] dark:text-[#62929E] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-[#6E1E1B] dark:text-[#E07A86] shrink-0 mt-0.5" />
            )
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#62929E] shrink-0 mt-0.5" />
          )}

          <div className="space-y-1.5 text-sm w-full">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                {!summary.reconciliation.hasBalanceColumn
                  ? "Balance column unmapped"
                  : summary.reconciliation.isMatched
                    ? "Balances reconciled"
                    : "Balance mismatch"}
              </h3>
              {summary.reconciliation.hasBalanceColumn && (
                <span
                  className={`text-xs font-semibold ${
                    summary.reconciliation.isMatched
                      ? "text-[#393A10] dark:text-[#62929E]"
                      : "text-[#6E1E1B] dark:text-[#E07A86]"
                  }`}
                >
                  {summary.reconciliation.isMatched
                    ? "Exact match"
                    : `Diff ${formatINR(summary.reconciliation.discrepancy)}`}
                </span>
              )}
            </div>

            {summary.reconciliation.hasBalanceColumn ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs font-num tabular-nums">
                <div>
                  <span className="text-[#2A1E17]/60 dark:text-[#B8AC99] block">
                    Opening
                  </span>
                  <strong className="privacy-amount text-[#142F40] dark:text-[#E7DECD]">
                    {formatINR(summary.reconciliation.openingBalance)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#2A1E17]/60 dark:text-[#B8AC99] block">
                    Credits
                  </span>
                  <strong className="privacy-amount text-[#393A10] dark:text-[#62929E]">
                    +{formatINR(summary.reconciliation.totalCredits)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#2A1E17]/60 dark:text-[#B8AC99] block">
                    Debits
                  </span>
                  <strong className="privacy-amount text-[#6E1E1B] dark:text-[#E07A86]">
                    −{formatINR(summary.reconciliation.totalDebits)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#2A1E17]/60 dark:text-[#B8AC99] block">
                    Closing
                  </span>
                  <strong className="privacy-amount text-[#142F40] dark:text-[#E7DECD]">
                    {formatINR(summary.reconciliation.closingBalance)}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                Map Balance column to audit totals
              </p>
            )}
          </div>
        </div>

        {/* Optional Gemini AI Categorisation */}
        <div className="monsoon-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-[#142F40] dark:text-[#E7DECD] font-display text-lg flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A6445D]" />
              <span>AI Classify Unknowns</span>
            </h3>
            <span className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99] font-num tabular-nums">
              {summary.unknownCount} left · PII scrubbed
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-[#2A1E17]/80 dark:text-[#E7DECD]/85 cursor-pointer">
              <input
                type="checkbox"
                checked={aiConsentChecked}
                onChange={(e) => setAiConsentChecked(e.target.checked)}
                className="rounded border-[#D2C4AE] dark:border-[#E7DECD]/30 bg-[#FAF6F0] dark:bg-[#18110E] accent-[#58111A] dark:accent-[#A6445D] w-4 h-4"
              />
              <span>Send scrubbed text only</span>
            </label>

            <button
              type="button"
              disabled={
                !aiConsentChecked ||
                isAiCategorising ||
                summary.unknownCount === 0
              }
              onClick={onCategoriseWithAi}
              className="btn-3d btn-3d-saffron rounded-lg px-4 py-2 text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isAiCategorising
                  ? "Classifying..."
                  : summary.unknownCount === 0
                    ? "All Classified"
                    : `Classify ${summary.unknownCount} Item(s)`}
              </span>
            </button>
          </div>

          {aiStatusMessage && (
            <p className="text-xs text-[#393A10] dark:text-[#62929E]">
              {aiStatusMessage}
            </p>
          )}
          {aiError && (
            <p className="text-xs text-[#6E1E1B] dark:text-[#E07A86]">
              {aiError}
            </p>
          )}
        </div>
      </div>

      {/* Charts Row: Monthly Trend + Category Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="monsoon-card rounded-2xl p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-[#62929E]" />
              <div>
                <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                  Monthly Cashflow
                </h3>
                <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
                  Income · Expenses · SIPs
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onJumpToFire}
              className="btn-3d btn-3d-mint rounded-lg px-3.5 py-2 text-xs"
            >
              <span>Simulate FIRE</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary.monthlyTrend}
                margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={chartColors.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke={chartColors.axis}
                  opacity={0.75}
                  tick={{ fontSize: 12, fill: chartColors.axis }}
                />
                <YAxis
                  stroke={chartColors.axis}
                  opacity={0.75}
                  tick={{ fontSize: 12, fill: chartColors.axis }}
                  tickFormatter={(v) => formatINR(Number(v), true)}
                />
                <Tooltip
                  cursor={{
                    fill: isLight
                      ? "rgba(98, 146, 158, 0.1)"
                      : "rgba(231, 222, 205, 0.08)",
                  }}
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    borderRadius: "12px",
                    color: chartColors.tooltipText,
                    fontSize: "12px",
                  }}
                  formatter={(value) => formatINR(Number(value ?? 0))}
                />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill={chartColors.income}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill={chartColors.expenses}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="investments"
                  name="Investments & SIP"
                  fill={chartColors.investments}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="monsoon-card rounded-2xl p-6 lg:col-span-5 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <PieChartIcon className="w-5 h-5 text-[#A6445D]" />
            <div>
              <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                Category Split
              </h3>
              <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
                True monthly spends
              </p>
            </div>
          </div>

          {donutData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#2A1E17]/60 dark:text-[#B8AC99] py-12">
              No categorized expenses
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 flex-1">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {donutData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={donutColors[idx % donutColors.length]}
                          stroke={chartColors.pieStroke}
                          strokeWidth={2}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderColor: chartColors.tooltipBorder,
                        borderRadius: "10px",
                        color: chartColors.tooltipText,
                        fontSize: "12px",
                      }}
                      formatter={(val) => formatINR(Number(val ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 text-xs">
                {donutData.map((item, idx) => {
                  const Icon = getCategoryIcon(item.category);
                  return (
                    <div
                      key={item.category}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{
                            color: donutColors[idx % donutColors.length],
                          }}
                        />
                        <span className="truncate text-[#2A1E17]/85 dark:text-[#E7DECD]/90">
                          {item.category}
                        </span>
                      </div>
                      <span className="font-num tabular-nums text-[#142F40] dark:text-[#E7DECD] font-semibold shrink-0">
                        {item.sharePct.toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Merchants, Recurring & Subscriptions, Unusual Spends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="monsoon-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#142F40] dark:text-[#E7DECD] font-display flex items-center gap-2">
              <Store className="w-4 h-4 text-[#62929E]" />
              <span>Top Merchants</span>
            </h3>
            <span className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              Total
            </span>
          </div>

          {summary.topMerchants.length === 0 ? (
            <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              No merchant spends
            </p>
          ) : (
            <ul className="divide-y divide-[#D2C4AE]/65 dark:divide-[#E7DECD]/10 text-sm">
              {summary.topMerchants.map((m) => {
                const Icon = getCategoryIcon(m.category);
                return (
                  <li
                    key={m.merchant}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#62929E] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-[#2A1E17] dark:text-[#E7DECD] truncate">
                          {m.merchant}
                        </p>
                        <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
                          {m.category} · {m.count}x
                        </p>
                      </div>
                    </div>
                    <span className="font-num font-semibold text-[#142F40] dark:text-[#E7DECD] tabular-nums privacy-amount shrink-0">
                      {formatINR(m.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="monsoon-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#142F40] dark:text-[#E7DECD] font-display flex items-center gap-2">
              <Repeat className="w-4 h-4 text-[#A6445D]" />
              <span>Subscriptions</span>
            </h3>
            <span className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              Monthly
            </span>
          </div>

          {summary.recurringPayments.length === 0 ? (
            <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              No recurring payments
            </p>
          ) : (
            <ul className="divide-y divide-[#D2C4AE]/65 dark:divide-[#E7DECD]/10 text-sm">
              {summary.recurringPayments.map((r) => {
                const Icon = getCategoryIcon(r.category);
                return (
                  <li
                    key={`${r.merchant}-${r.category}`}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#A6445D] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-[#2A1E17] dark:text-[#E7DECD] truncate">
                          {r.merchant}
                        </p>
                        <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
                          {r.monthsActive} mo · {r.lastDate}
                        </p>
                      </div>
                    </div>
                    <span className="font-num font-semibold text-[#58111A] dark:text-[#E7DECD] tabular-nums privacy-amount shrink-0">
                      {formatINR(r.averageAmount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="monsoon-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#142F40] dark:text-[#E7DECD] font-display flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#6E1E1B] dark:text-[#E07A86]" />
              <span>Unusual Spends</span>
            </h3>
            <span className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              Outliers
            </span>
          </div>

          {summary.unusualSpends.length === 0 ? (
            <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
              No outlier spends detected
            </p>
          ) : (
            <ul className="divide-y divide-[#D2C4AE]/65 dark:divide-[#E7DECD]/10 text-sm">
              {summary.unusualSpends.map((u) => {
                const Icon = getCategoryIcon(u.category);
                return (
                  <li
                    key={u.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#6E1E1B] dark:text-[#E07A86] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-[#2A1E17] dark:text-[#E7DECD] truncate">
                          {u.merchant}
                        </p>
                        <p className="text-xs text-[#2A1E17]/60 dark:text-[#B8AC99]">
                          {u.displayDate} · {u.ratioToMedian}x median
                        </p>
                      </div>
                    </div>
                    <span className="font-num font-semibold text-[#6E1E1B] dark:text-[#E07A86] tabular-nums privacy-amount shrink-0">
                      {formatINR(u.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
