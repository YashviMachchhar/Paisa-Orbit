import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Anchor,
  Briefcase,
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  Crown,
  Download,
  Feather,
  Flame,
  Percent,
  RefreshCw,
  RotateCcw,
  Sliders,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getCategoryIcon } from "../lib/categoryIcons";
import { calculateFire, simulateOneChangeCut } from "../lib/fireMath";
import { formatINR } from "../lib/indianFormat";
import { CategoryBreakdownItem, CategoryName, FireInputs } from "../lib/types";
import { ThemeMode } from "./CompoundHorizonBackground";

interface FireCalculatorProps {
  inputs: FireInputs;
  onChangeInputs: (next: FireInputs) => void;
  onSyncFromStatement: () => void;
  hasStatementData: boolean;
  categoryBreakdown: CategoryBreakdownItem[];
  timeMachineYear: number;
  onTimeMachineYearChange: (year: number) => void;
  onOpenShareCard: () => void;
  theme: ThemeMode;
}

const FALLBACK_CUT_CATEGORIES: Array<{
  category: CategoryName;
  monthlyAverage: number;
}> = [
  { category: "Food & Dining", monthlyAverage: 8500 },
  { category: "Shopping", monthlyAverage: 7000 },
  { category: "Travel", monthlyAverage: 6000 },
  { category: "Subscriptions", monthlyAverage: 1800 },
];

export function FireCalculator({
  inputs,
  onChangeInputs,
  onSyncFromStatement,
  hasStatementData,
  categoryBreakdown,
  timeMachineYear,
  onTimeMachineYearChange,
  onOpenShareCard,
  theme,
}: FireCalculatorProps) {
  const result = useMemo(() => calculateFire(inputs), [inputs]);
  const isLight = theme === "light";

  const chartPalette = {
    corpus: isLight ? "#62929E" : "#62929E",
    milestone: isLight ? "#393A10" : "#E7DECD",
    accent: isLight ? "#58111A" : "#A6445D",
    axis: isLight ? "#142F40" : "#E7DECD",
    grid: isLight ? "rgba(42, 30, 23, 0.1)" : "rgba(231, 222, 205, 0.1)",
    tooltipBg: isLight ? "#FAF6F0" : "#241A16",
    tooltipBorder: isLight ? "#D2C4AE" : "rgba(231, 222, 205, 0.22)",
    tooltipText: isLight ? "#2A1E17" : "#E7DECD",
  };

  const cutCategories = useMemo(() => {
    const fromStmt = categoryBreakdown
      .filter((c) => c.category !== "Rent & Housing" && c.monthlyAverage >= 300)
      .slice(0, 5)
      .map((c) => ({
        category: c.category,
        monthlyAverage: c.monthlyAverage,
      }));
    return fromStmt.length > 0 ? fromStmt : FALLBACK_CUT_CATEGORIES;
  }, [categoryBreakdown]);

  const [categoryCuts, setCategoryCuts] = useState<Record<string, number>>({});

  const totalOneChangeCut = useMemo(
    () =>
      cutCategories.reduce(
        (sum, c) =>
          sum + Math.min(c.monthlyAverage, categoryCuts[c.category] ?? 0),
        0,
      ),
    [cutCategories, categoryCuts],
  );

  const oneChangeImpact = useMemo(
    () => simulateOneChangeCut(inputs, totalOneChangeCut),
    [inputs, totalOneChangeCut],
  );

  const maxProjectionYear =
    result.projection[result.projection.length - 1]?.year ?? 30;
  const clampedTimeYear = Math.min(timeMachineYear, maxProjectionYear);
  const timeMachinePoint =
    result.projection.find((p) => p.year === clampedTimeYear) ??
    result.projection[0];

  const timeProgressPct =
    result.fireNumber > 0 && timeMachinePoint
      ? Math.min(100, (timeMachinePoint.corpus / result.fireNumber) * 100)
      : 100;

  const updateField = (field: keyof FireInputs, raw: string) => {
    const num = Number.parseFloat(raw);
    onChangeInputs({
      ...inputs,
      [field]: Number.isFinite(num) ? num : 0,
    });
  };

  return (
    <div className="space-y-8">
      {/* Main FIRE Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editable Inputs Panel */}
        <div className="monsoon-card rounded-2xl p-6 lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#D2C4AE] dark:border-[#E7DECD]/12 pb-4">
            <div className="flex items-center gap-2.5">
              <Flame className="w-5 h-5 text-[#58111A] dark:text-[#A6445D]" />
              <div>
                <h2 className="text-2xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                  FIRE Parameters
                </h2>
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  {hasStatementData
                    ? "Synced from statement"
                    : "Editable assumptions"}
                </p>
              </div>
            </div>
            {hasStatementData && (
              <button
                type="button"
                onClick={onSyncFromStatement}
                className="btn-3d btn-3d-surface rounded-lg px-3 py-1.5 text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#62929E]" />
                <span>Sync</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NumberField
              label="Current Age"
              Icon={User}
              value={inputs.currentAge}
              min={18}
              max={85}
              step={1}
              suffix="yrs"
              onChange={(v) => updateField("currentAge", v)}
            />
            <NumberField
              label="Target Age"
              Icon={Compass}
              value={inputs.targetAge}
              min={inputs.currentAge}
              max={95}
              step={1}
              suffix="yrs"
              onChange={(v) => updateField("targetAge", v)}
            />
            <NumberField
              label="Monthly Expenses"
              Icon={Wallet}
              value={inputs.monthlyExpenses}
              min={0}
              step={1000}
              isCurrency
              onChange={(v) => updateField("monthlyExpenses", v)}
            />
            <NumberField
              label="Monthly SIP"
              Icon={TrendingUp}
              value={inputs.monthlyInvestment}
              min={-500000}
              step={1000}
              isCurrency
              onChange={(v) => updateField("monthlyInvestment", v)}
            />
            <NumberField
              label="Current Corpus"
              Icon={Briefcase}
              value={inputs.currentCorpus}
              min={0}
              step={50000}
              isCurrency
              onChange={(v) => updateField("currentCorpus", v)}
            />
            <NumberField
              label="Part-Time Income"
              Icon={Coffee}
              value={inputs.partTimeIncome}
              min={0}
              step={1000}
              isCurrency
              onChange={(v) => updateField("partTimeIncome", v)}
            />
            <NumberField
              label="Expected Return"
              Icon={Percent}
              value={inputs.expectedReturnPct}
              min={-20}
              max={35}
              step={0.5}
              suffix="% p.a."
              onChange={(v) => updateField("expectedReturnPct", v)}
            />
            <NumberField
              label="Inflation"
              Icon={Percent}
              value={inputs.inflationPct}
              min={0}
              max={20}
              step={0.5}
              suffix="% p.a."
              onChange={(v) => updateField("inflationPct", v)}
            />
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#2A1E17]/80 dark:text-[#E7DECD]/85 font-medium inline-flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-[#58111A] dark:text-[#A6445D]" />
                <span>Withdrawal Rate (SWR)</span>
              </span>
              <div className="flex items-center gap-1.5">
                {[3.0, 3.5, 4.0].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() =>
                      onChangeInputs({ ...inputs, withdrawalRatePct: rate })
                    }
                    className={`px-2 py-0.5 rounded text-xs font-num font-semibold cursor-pointer transition-colors ${
                      Math.abs(inputs.withdrawalRatePct - rate) < 0.05
                        ? "bg-[#58111A] dark:bg-[#A6445D] text-[#FAF6F0]"
                        : "bg-[#F3ECE0] dark:bg-[#18110E] text-[#2A1E17]/75 dark:text-[#B8AC99] border border-[#D2C4AE] dark:border-[#E7DECD]/15"
                    }`}
                  >
                    {rate}%
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              value={inputs.withdrawalRatePct}
              min={0.5}
              max={15}
              step={0.1}
              aria-label="Withdrawal Rate percentage"
              onChange={(e) => updateField("withdrawalRatePct", e.target.value)}
              className="w-full rounded-xl bg-[#F3ECE0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/18 px-3 py-2 text-sm text-[#142F40] dark:text-[#E7DECD] font-num focus:outline-none focus:border-[#58111A] dark:focus:border-[#A6445D]"
            />
          </div>

          {result.negativeRealReturn && (
            <div className="rounded-xl border border-[#A6445D]/45 bg-[#A6445D]/10 p-3 flex items-center gap-2.5 text-xs text-[#2A1E17] dark:text-[#E7DECD]">
              <AlertTriangle className="w-4 h-4 text-[#6E1E1B] dark:text-[#E07A86] shrink-0" />
              <span className="font-num">
                Negative real return ({result.realReturnPct.toFixed(2)}% p.a.)
              </span>
            </div>
          )}
        </div>

        {/* FIRE Targets & Projection Chart */}
        <div className="lg:col-span-7 space-y-6">
          <div className="monsoon-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#393A10] dark:text-[#62929E] flex items-center gap-2">
                  <span>Target FIRE Corpus</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-num">
                    Real return {result.realReturnPct.toFixed(2)}%
                  </span>
                </p>
                <div className="flex flex-wrap items-baseline gap-3 mt-1">
                  <span className="text-3xl md:text-4xl font-bold text-[#142F40] dark:text-[#E7DECD] font-num privacy-amount">
                    {formatINR(result.fireNumber, true)}
                  </span>
                  <span className="text-sm text-[#2A1E17]/65 dark:text-[#B8AC99] font-num privacy-amount">
                    ({formatINR(result.fireNumber)})
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenShareCard}
                className="btn-3d btn-3d-saffron rounded-xl px-4 py-2.5 text-xs self-start"
              >
                <Download className="w-4 h-4" />
                <span>Share Card (PNG)</span>
              </button>
            </div>

            {/* Reachability Hero Stat */}
            <div className="rounded-xl bg-[#F3ECE0]/90 dark:bg-[#18110E]/80 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              {result.reachable ? (
                <>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#393A10] dark:text-[#62929E] shrink-0" />
                    <div>
                      <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                        {result.alreadyReached ? "Target reached" : "Time to FIRE"}
                      </p>
                      <p className="text-xl sm:text-2xl font-bold text-[#393A10] dark:text-[#E7DECD] font-num">
                        {result.alreadyReached
                          ? "0 years · Ready today"
                          : `${result.yearsToFire} yrs · Age ${result.fireAge}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-[#2A1E17]/75 dark:text-[#B8AC99] sm:text-right font-num">
                    <p>
                      Target age:{" "}
                      <strong className="text-[#142F40] dark:text-[#E7DECD]">
                        {inputs.targetAge}
                      </strong>
                    </p>
                    <p>
                      {result.fireAge !== null &&
                      result.fireAge <= inputs.targetAge
                        ? `${(inputs.targetAge - result.fireAge).toFixed(1)} yrs early`
                        : result.fireAge !== null
                          ? `+${(result.fireAge - inputs.targetAge).toFixed(1)} yrs past target`
                          : ""}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#6E1E1B] dark:text-[#E07A86] shrink-0" />
                  <div>
                    <p className="text-base font-bold text-[#6E1E1B] dark:text-[#E07A86] font-display">
                      Not reachable with these inputs (beyond 60 years)
                    </p>
                    <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                      Adjust SIP, expenses, or One Change sliders
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 4 FIRE Variants with Dedicated Icons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F3ECE0]/85 dark:bg-[#18110E]/65 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-3.5">
                <p className="text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] inline-flex items-center gap-1.5">
                  <Feather className="w-3.5 h-3.5 text-[#393A10] dark:text-[#62929E]" />
                  <span>Lean (70%)</span>
                </p>
                <p className="text-base font-bold text-[#142F40] dark:text-[#E7DECD] font-num mt-1 privacy-amount">
                  {formatINR(result.leanFireNumber, true)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3ECE0]/85 dark:bg-[#18110E]/65 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-3.5">
                <p className="text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-[#58111A] dark:text-[#A6445D]" />
                  <span>Fat (150%)</span>
                </p>
                <p className="text-base font-bold text-[#58111A] dark:text-[#A6445D] font-num mt-1 privacy-amount">
                  {formatINR(result.fatFireNumber, true)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3ECE0]/85 dark:bg-[#18110E]/65 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-3.5">
                <p className="text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] inline-flex items-center gap-1.5">
                  <Anchor className="w-3.5 h-3.5 text-[#62929E]" />
                  <span>Coast ({inputs.targetAge})</span>
                </p>
                <p className="text-base font-bold text-[#62929E] font-num mt-1 privacy-amount">
                  {formatINR(result.coastFireNumber, true)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3ECE0]/85 dark:bg-[#18110E]/65 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-3.5">
                <p className="text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] inline-flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#A6445D]" />
                  <span>Barista</span>
                </p>
                <p className="text-base font-bold text-[#142F40] dark:text-[#E7DECD] font-num mt-1 privacy-amount">
                  {formatINR(result.baristaFireNumber, true)}
                </p>
              </div>
            </div>

            {/* Projection Chart */}
            <div className="h-72 w-full pt-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={result.projection}
                  margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="corpusGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={chartPalette.corpus}
                        stopOpacity={0.36}
                      />
                      <stop
                        offset="95%"
                        stopColor={chartPalette.corpus}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartPalette.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="age"
                    stroke={chartPalette.axis}
                    opacity={0.75}
                    tick={{ fontSize: 12, fill: chartPalette.axis }}
                    tickFormatter={(v) => `Age ${v}`}
                  />
                  <YAxis
                    stroke={chartPalette.axis}
                    opacity={0.75}
                    tick={{ fontSize: 12, fill: chartPalette.axis }}
                    tickFormatter={(v) => formatINR(Number(v), true)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartPalette.tooltipBg,
                      borderColor: chartPalette.tooltipBorder,
                      borderRadius: "12px",
                      color: chartPalette.tooltipText,
                      fontSize: "12px",
                    }}
                    labelFormatter={(age) => `Age ${age}`}
                    formatter={(val, name) => [
                      formatINR(Number(val ?? 0), true),
                      String(name),
                    ]}
                  />
                  <ReferenceLine
                    y={result.fireNumber}
                    stroke={chartPalette.accent}
                    strokeDasharray="5 5"
                    label={{
                      value: "FIRE Target",
                      fill: chartPalette.accent,
                      fontSize: 11,
                      position: "insideTopRight",
                    }}
                  />
                  {timeMachinePoint && (
                    <ReferenceLine
                      x={timeMachinePoint.age}
                      stroke={chartPalette.milestone}
                      strokeWidth={2}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="corpus"
                    name="Projected Corpus"
                    stroke={chartPalette.corpus}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#corpusGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="totalContributed"
                    name="Total Principal"
                    stroke={chartPalette.accent}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Standout Features: One Change + Time Machine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* One Change */}
        <section
          className="monsoon-card rounded-2xl p-6 space-y-5"
          aria-label="One Change Simulator"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-5 h-5 text-[#58111A] dark:text-[#A6445D]" />
              <div>
                <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                  One Change
                </h3>
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  Cut spend → boost SIP
                </p>
              </div>
            </div>
            {totalOneChangeCut > 0 && (
              <button
                type="button"
                onClick={() => setCategoryCuts({})}
                className="inline-flex items-center gap-1 text-xs text-[#2A1E17]/70 dark:text-[#B8AC99] hover:text-[#58111A] dark:hover:text-[#E7DECD] cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="rounded-xl bg-[#F3ECE0]/90 dark:bg-[#18110E]/80 border border-[#D2C4AE] dark:border-[#62929E]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                Redirected{" "}
                <strong className="text-[#58111A] dark:text-[#A6445D] font-num privacy-amount">
                  {formatINR(totalOneChangeCut)}/mo
                </strong>
              </p>
              <p className="text-xl font-bold text-[#393A10] dark:text-[#62929E] font-num mt-0.5">
                {totalOneChangeCut === 0
                  ? "Slide category to test"
                  : oneChangeImpact.becameReachable
                    ? `Unlocked in ${oneChangeImpact.newYearsToFire} yrs`
                    : oneChangeImpact.monthsSaved !== null
                      ? `${oneChangeImpact.monthsSaved} mo earlier`
                      : "Beyond 60-yr horizon"}
              </p>
            </div>

            {totalOneChangeCut > 0 && (
              <button
                type="button"
                onClick={() => {
                  onChangeInputs({
                    ...inputs,
                    monthlyExpenses: Math.max(
                      0,
                      inputs.monthlyExpenses - totalOneChangeCut,
                    ),
                    monthlyInvestment:
                      inputs.monthlyInvestment + totalOneChangeCut,
                  });
                  setCategoryCuts({});
                }}
                className="btn-3d btn-3d-mint rounded-lg px-3.5 py-2 text-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Apply</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            {cutCategories.map((cat) => {
              const Icon = getCategoryIcon(cat.category);
              const cutVal = Math.min(
                cat.monthlyAverage,
                categoryCuts[cat.category] ?? 0,
              );
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#2A1E17] dark:text-[#E7DECD] inline-flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-[#62929E]" />
                      <span>{cat.category}</span>
                    </span>
                    <span className="font-num text-[#2A1E17]/75 dark:text-[#B8AC99]">
                      −
                      <strong className="text-[#58111A] dark:text-[#A6445D] privacy-amount">
                        {formatINR(cutVal)}
                      </strong>{" "}
                      /{" "}
                      <span className="privacy-amount">
                        {formatINR(cat.monthlyAverage)}
                      </span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={cat.monthlyAverage}
                    step={Math.max(
                      100,
                      Math.round(cat.monthlyAverage / 20 / 100) * 100,
                    )}
                    value={cutVal}
                    aria-label={`Monthly cut for ${cat.category}`}
                    onChange={(e) =>
                      setCategoryCuts((prev) => ({
                        ...prev,
                        [cat.category]: Number(e.target.value),
                      }))
                    }
                    className="monsoon-slider w-full"
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Time Machine */}
        <section
          className="monsoon-card rounded-2xl p-6 flex flex-col justify-between space-y-5"
          aria-label="Time Machine Scrubber"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-[#62929E]" />
              <div>
                <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                  Time Machine
                </h3>
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  Scrub corpus &amp; 3D horizon
                </p>
              </div>
            </div>
            <span className="text-xs font-num font-semibold text-[#58111A] dark:text-[#A6445D]">
              Yr {clampedTimeYear} · Age {timeMachinePoint?.age ?? inputs.currentAge}
            </span>
          </div>

          <div className="space-y-3">
            <input
              type="range"
              min={0}
              max={maxProjectionYear}
              step={1}
              value={clampedTimeYear}
              aria-label="Time Machine Year Scrubber"
              onChange={(e) => onTimeMachineYearChange(Number(e.target.value))}
              className="monsoon-slider w-full"
            />
            <div className="flex justify-between text-[11px] text-[#2A1E17]/60 dark:text-[#B8AC99] font-num">
              <span>Age {inputs.currentAge}</span>
              <span>+{Math.round(maxProjectionYear / 2)} yrs</span>
              <span>Age {inputs.currentAge + maxProjectionYear}</span>
            </div>
          </div>

          {timeMachinePoint && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#F3ECE0]/90 dark:bg-[#18110E]/80 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-4">
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  Corpus
                </p>
                <p className="text-xl font-bold text-[#62929E] font-num mt-1 privacy-amount">
                  {formatINR(timeMachinePoint.corpus, true)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3ECE0]/90 dark:bg-[#18110E]/80 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-4">
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  Principal
                </p>
                <p className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-num mt-1 privacy-amount">
                  {formatINR(timeMachinePoint.totalContributed, true)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3ECE0]/90 dark:bg-[#18110E]/80 border border-[#D2C4AE] dark:border-[#E7DECD]/12 p-4">
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  FIRE Goal
                </p>
                <p className="text-xl font-bold text-[#58111A] dark:text-[#A6445D] font-num mt-1">
                  {timeProgressPct.toFixed(0)}%
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-[#F3ECE0]/75 dark:bg-[#18110E]/55 border border-[#D2C4AE] dark:border-[#E7DECD]/12 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#2A1E17]/70 dark:text-[#B8AC99]">
            <Compass className="w-4 h-4 text-[#62929E] shrink-0" />
            <span>
              Today&apos;s rupees ({inputs.inflationPct}% inflation) · Educational estimate
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  Icon: typeof User;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  isCurrency?: boolean;
  onChange: (val: string) => void;
}

function NumberField({
  label,
  Icon,
  value,
  min,
  max,
  step,
  suffix,
  isCurrency,
  onChange,
}: NumberFieldProps) {
  return (
    <label className="space-y-1.5 text-xs block">
      <span className="text-[#2A1E17]/80 dark:text-[#B8AC99] font-medium inline-flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-[#62929E]" />
        <span>{label}</span>
      </span>
      <div className="relative flex items-center">
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full rounded-xl bg-[#F3ECE0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/18 px-3 py-2 text-sm text-[#142F40] dark:text-[#E7DECD] font-num focus:outline-none focus:border-[#58111A] dark:focus:border-[#A6445D] ${
            isCurrency ? "privacy-amount" : ""
          } ${suffix ? "pr-14" : ""}`}
        />
        {suffix && (
          <span className="absolute right-3 text-[11px] text-[#2A1E17]/55 dark:text-[#B8AC99]/75 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}
