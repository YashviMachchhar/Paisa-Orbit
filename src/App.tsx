import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Moon,
  ReceiptText,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import {
  CompoundHorizonBackground,
  ThemeMode,
} from "./components/CompoundHorizonBackground";
import { FireCalculator } from "./components/FireCalculator";
import { FireShareCardModal } from "./components/FireShareCardModal";
import { StatementDashboard } from "./components/StatementDashboard";
import { StatementUploader } from "./components/StatementUploader";
import { TransactionTable } from "./components/TransactionTable";
import { computeStatementSummary } from "./lib/analytics";
import {
  isExcludedExpenseCategory,
  isInvestmentCategory,
} from "./lib/categorizer";
import { calculateFire } from "./lib/fireMath";
import { scrubPiiForAi } from "./lib/indianFormat";
import { generateSampleStatement } from "./lib/sampleData";
import { applyColumnMapping, parseStatementFile } from "./lib/statementParser";
import {
  CategoryName,
  ColumnMapping,
  FireInputs,
  ParsedRawTable,
  Transaction,
} from "./lib/types";

const THEME_STORAGE_KEY = "paisa-orbit-theme";

const DEFAULT_FIRE_INPUTS: FireInputs = {
  currentAge: 29,
  targetAge: 45,
  monthlyExpenses: 50000,
  monthlyInvestment: 40000,
  currentCorpus: 850000,
  expectedReturnPct: 12,
  inflationPct: 6,
  withdrawalRatePct: 3.5,
  partTimeIncome: 0,
};

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage read errors
  }
  return "dark";
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [rawTable, setRawTable] = useState<ParsedRawTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [needsPasswordForFile, setNeedsPasswordForFile] = useState<File | null>(
    null,
  );
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [privacyShield, setPrivacyShield] = useState(false);
  const [fireInputs, setFireInputs] = useState<FireInputs>(DEFAULT_FIRE_INPUTS);
  const [timeMachineYear, setTimeMachineYear] = useState<number>(0);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const [isAiCategorising, setIsAiCategorising] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const fireSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const summary = useMemo(
    () => computeStatementSummary(transactions),
    [transactions],
  );
  const fireResult = useMemo(() => calculateFire(fireInputs), [fireInputs]);

  const syncFireFromSummary = (txs: Transaction[]) => {
    const sum = computeStatementSummary(txs);
    if (txs.length === 0) return;
    const suggestedInvestment =
      sum.monthlyAverageInvestments > 0
        ? sum.monthlyAverageInvestments
        : Math.max(0, sum.monthlyAverageIncome - sum.monthlyAverageExpenses);

    setFireInputs((prev) => ({
      ...prev,
      monthlyExpenses: Math.max(0, sum.monthlyAverageExpenses),
      monthlyInvestment: Math.max(0, suggestedInvestment),
    }));
  };

  const handleFileSelected = async (file: File, password?: string) => {
    setIsParsing(true);
    setParseError(null);
    setPasswordError(null);
    setAiStatusMessage(null);
    setAiError(null);

    try {
      const parsed = await parseStatementFile(file, password);
      if (parsed.needsPassword) {
        setNeedsPasswordForFile(file);
        setPasswordError(parsed.passwordError ?? null);
        setIsParsing(false);
        return;
      }

      setNeedsPasswordForFile(null);
      if (parsed.errorMessage) {
        setRawTable(null);
        setMapping(null);
        setTransactions([]);
        setParseError(parsed.errorMessage);
        setIsParsing(false);
        return;
      }

      setRawTable(parsed);
      setMapping(parsed.suggestedMapping);
      const txs = applyColumnMapping(parsed, parsed.suggestedMapping);
      if (txs.length === 0) {
        setTransactions([]);
        setParseError(
          "No valid dated transactions detected. Adjust Column Mapping.",
        );
      } else {
        setTransactions(txs);
        syncFireFromSummary(txs);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to parse statement.";
      setParseError(msg);
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    setParseError(null);
    setNeedsPasswordForFile(null);
    setPasswordError(null);
    setAiStatusMessage(null);
    setAiError(null);

    const sample = generateSampleStatement();
    setRawTable(sample.rawTable);
    setMapping(sample.mapping);
    setTransactions(sample.transactions);
    syncFireFromSummary(sample.transactions);
  };

  const handleApplyMapping = () => {
    if (!rawTable || !mapping) return;
    setParseError(null);
    const txs = applyColumnMapping(rawTable, mapping);
    if (txs.length === 0) {
      setParseError("No valid transactions found with this mapping.");
      setTransactions([]);
      return;
    }
    setTransactions(txs);
    syncFireFromSummary(txs);
  };

  const handleUpdateCategory = (txId: string, newCategory: CategoryName) => {
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId
          ? {
              ...tx,
              category: newCategory,
              source: "manual",
              isExcludedExpense: isExcludedExpenseCategory(newCategory),
              isInvestment: isInvestmentCategory(newCategory),
            }
          : tx,
      ),
    );
  };

  const handleUpdateDescription = (txId: string, newDescription: string) => {
    const trimmed = newDescription.trim();
    if (!trimmed) return;
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId ? { ...tx, description: trimmed } : tx,
      ),
    );
  };

  const handleCategoriseWithAi = async () => {
    const unknowns = transactions.filter((tx) => tx.category === "Other");
    if (unknowns.length === 0) return;

    setIsAiCategorising(true);
    setAiError(null);
    setAiStatusMessage(null);

    try {
      const payload = unknowns.slice(0, 60).map((tx) => ({
        id: tx.id,
        description: scrubPiiForAi(tx.description),
        type:
          tx.credit > 0 && tx.debit === 0
            ? ("credit" as const)
            : ("debit" as const),
        amount: tx.debit > 0 ? tx.debit : tx.credit,
      }));

      const res = await fetch("/api/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      });

      const data = (await res.json()) as {
        results?: Array<{ id: string; category: CategoryName }>;
        error?: string;
      };

      if (!res.ok) {
        setAiError(data.error || "Gemini categorisation failed.");
        return;
      }

      const categoryMap = new Map(
        (data.results ?? []).map((r) => [r.id, r.category]),
      );

      let updatedCount = 0;
      setTransactions((prev) =>
        prev.map((tx) => {
          const nextCat = categoryMap.get(tx.id);
          if (nextCat && nextCat !== tx.category) {
            updatedCount += 1;
            return {
              ...tx,
              category: nextCat,
              source: "gemini",
              isExcludedExpense: isExcludedExpenseCategory(nextCat),
              isInvestment: isInvestmentCategory(nextCat),
            };
          }
          return tx;
        }),
      );

      setAiStatusMessage(
        updatedCount > 0
          ? `Classified ${updatedCount} item(s).`
          : "No items required updates.",
      );
    } catch {
      setAiError("Network error contacting AI service.");
    } finally {
      setIsAiCategorising(false);
    }
  };

  const handleClearAllData = () => {
    setRawTable(null);
    setMapping(null);
    setTransactions([]);
    setParseError(null);
    setNeedsPasswordForFile(null);
    setPasswordError(null);
    setAiStatusMessage(null);
    setAiError(null);
    setFireInputs(DEFAULT_FIRE_INPUTS);
    setTimeMachineYear(0);
    setIsShareOpen(false);
  };

  const effectiveSavingsRate =
    transactions.length > 0
      ? summary.savingsRatePct
      : fireInputs.monthlyExpenses + fireInputs.monthlyInvestment > 0
        ? (fireInputs.monthlyInvestment /
            (fireInputs.monthlyExpenses + fireInputs.monthlyInvestment)) *
          100
        : 25;

  const maxProjectionYear =
    fireResult.projection[fireResult.projection.length - 1]?.year ?? 30;
  const horizonGrowthFactor =
    maxProjectionYear > 0
      ? Math.min(1, timeMachineYear / maxProjectionYear)
      : 0;

  return (
    <div
      className={`min-h-screen relative text-[#2A1E17] dark:text-[#E7DECD] transition-colors duration-300 ${
        privacyShield ? "privacy-shield-active" : ""
      }`}
    >
      <CompoundHorizonBackground
        savingsRatePct={effectiveSavingsRate}
        growthFactor={horizonGrowthFactor}
        theme={theme}
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#D2C4AE] dark:border-[#E7DECD]/14 bg-[#F3ECE0]/85 dark:bg-[#18110E]/82 backdrop-blur-md transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="text-2xl font-bold tracking-tight text-[#142F40] dark:text-[#E7DECD] font-display whitespace-nowrap shrink-0"
          >
            Paisa Orbit
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#2A1E17]/75 dark:text-[#B8AC99]"
          >
            <a
              href="#analyser"
              className="inline-flex items-center gap-1.5 hover:text-[#58111A] dark:hover:text-[#E7DECD] transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#62929E]" />
              <span>Analyser</span>
            </a>
            <a
              href="#ledger"
              className="inline-flex items-center gap-1.5 hover:text-[#58111A] dark:hover:text-[#E7DECD] transition-colors whitespace-nowrap shrink-0"
            >
              <ReceiptText className="w-4 h-4 text-[#62929E]" />
              <span>Ledger</span>
            </a>
            <a
              href="#fire"
              className="inline-flex items-center gap-1.5 hover:text-[#58111A] dark:hover:text-[#E7DECD] transition-colors whitespace-nowrap shrink-0"
            >
              <Flame className="w-4 h-4 text-[#A6445D]" />
              <span>FIRE Lab</span>
            </a>
            <a
              href="#time-machine"
              className="inline-flex items-center gap-1.5 hover:text-[#58111A] dark:hover:text-[#E7DECD] transition-colors whitespace-nowrap shrink-0"
            >
              <Clock className="w-4 h-4 text-[#62929E]" />
              <span>Time Machine</span>
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
              }
              aria-label={
                theme === "dark"
                  ? "Switch to Champagne Silk light theme"
                  : "Switch to Espresso Noir dark theme"
              }
              title={
                theme === "dark"
                  ? "Champagne Silk (Light)"
                  : "Espresso Noir (Dark)"
              }
              className="btn-3d btn-3d-surface rounded-xl px-3 py-2 text-xs"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-[#E7DECD]" />
              ) : (
                <Moon className="w-4 h-4 text-[#58111A]" />
              )}
              <span className="hidden sm:inline">
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPrivacyShield((prev) => !prev)}
              aria-pressed={privacyShield}
              className={`btn-3d rounded-xl px-3.5 py-2 text-xs ${
                privacyShield ? "btn-3d-mint" : "btn-3d-surface"
              }`}
            >
              {privacyShield ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Shield On</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#58111A] dark:text-[#A6445D]" />
                  <span>Privacy Shield</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-10"
      >
        {/* Scannable Hero Banner */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#58111A] dark:text-[#A6445D]">
              <ShieldCheck className="w-4 h-4" />
              <span>Zero-Storage Statement Analyser</span>
              <span aria-hidden="true">·</span>
              <span>Indian FIRE Lab</span>
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display leading-[1.06] text-balance">
              Decode cashflow. Chart your orbit to FIRE.
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#2A1E17]/70 dark:text-[#B8AC99]">
              <span>100% in-browser parsing</span>
              <span aria-hidden="true">·</span>
              <span>SIPs counted as savings</span>
              <span aria-hidden="true">·</span>
              <span>Today&apos;s rupees</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleClearAllData}
              disabled={transactions.length === 0 && !rawTable}
              className="btn-3d btn-3d-coral rounded-xl px-4 py-2.5 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear all data</span>
            </button>
          </div>
        </section>

        {/* Statement Uploader & Analyser */}
        <div id="analyser" className="space-y-8 scroll-mt-24">
          <StatementUploader
            rawTable={rawTable}
            mapping={mapping}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            onMappingChange={setMapping}
            onApplyMapping={handleApplyMapping}
            isParsing={isParsing}
            errorMessage={parseError}
            needsPasswordForFile={needsPasswordForFile}
            passwordError={passwordError}
            hasTransactions={transactions.length > 0}
          />

          {transactions.length > 0 && (
            <StatementDashboard
              key={rawTable?.fileName ?? "statement"}
              summary={summary}
              onCategoriseWithAi={handleCategoriseWithAi}
              isAiCategorising={isAiCategorising}
              aiStatusMessage={aiStatusMessage}
              aiError={aiError}
              onJumpToFire={() =>
                fireSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              theme={theme}
            />
          )}
        </div>

        {/* Editable Transaction Ledger */}
        {transactions.length > 0 && (
          <div id="ledger" className="scroll-mt-24">
            <TransactionTable
              transactions={transactions}
              onUpdateCategory={handleUpdateCategory}
              onUpdateDescription={handleUpdateDescription}
            />
          </div>
        )}

        {/* FIRE Calculator, One Change, and Time Machine */}
        <div id="fire" ref={fireSectionRef} className="space-y-4 scroll-mt-24">
          <div id="time-machine" className="scroll-mt-24">
            <FireCalculator
              inputs={fireInputs}
              onChangeInputs={setFireInputs}
              onSyncFromStatement={() => syncFireFromSummary(transactions)}
              hasStatementData={transactions.length > 0}
              categoryBreakdown={summary.categoryBreakdown}
              timeMachineYear={timeMachineYear}
              onTimeMachineYearChange={setTimeMachineYear}
              onOpenShareCard={() => setIsShareOpen(true)}
              theme={theme}
            />
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[#D2C4AE] dark:border-[#E7DECD]/14 mt-14 py-7 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
          <span>Paisa Orbit · Browser-only processing</span>
          <span>Estimates in today&apos;s rupees · Not financial advice</span>
        </div>
      </footer>

      <FireShareCardModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        inputs={fireInputs}
        result={fireResult}
        savingsRatePct={effectiveSavingsRate}
        theme={theme}
      />
    </div>
  );
}
