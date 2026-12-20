import assert from "node:assert/strict";
import { computeStatementSummary } from "../src/lib/analytics";
import { calculateFire, simulateOneChangeCut } from "../src/lib/fireMath";
import {
  formatINR,
  parseIndianDate,
  parseIndianNumber,
  scrubPiiForAi,
} from "../src/lib/indianFormat";
import { generateSampleStatement } from "../src/lib/sampleData";
import { applyColumnMapping, parseStatementFile } from "../src/lib/statementParser";

async function runTests() {
  console.log("Running Paisa Orbit quality check tests...");

  // Test 1: Monthly expenses 50,000 at 4% withdrawal rate -> ₹1.5 crore (1,50,00,000)
  const fireTest1 = calculateFire({
    currentAge: 30,
    targetAge: 45,
    monthlyExpenses: 50000,
    monthlyInvestment: 40000,
    currentCorpus: 500000,
    expectedReturnPct: 12,
    inflationPct: 6,
    withdrawalRatePct: 4,
    partTimeIncome: 0,
  });
  assert.equal(fireTest1.fireNumber, 15000000, "50k/mo at 4% SWR must equal ₹1.5 crore");
  assert.equal(formatINR(fireTest1.fireNumber, true), "₹1.50 Cr");
  assert.equal(fireTest1.leanFireNumber, 10500000, "Lean FIRE = 70% of 1.5 Cr = 1.05 Cr");
  assert.equal(fireTest1.fatFireNumber, 22500000, "Fat FIRE = 150% of 1.5 Cr = 2.25 Cr");
  assert.ok(fireTest1.reachable && fireTest1.yearsToFire !== null);

  // Test 2: Zero income, negative savings, and return lower than inflation
  const fireNegative = calculateFire({
    currentAge: 35,
    targetAge: 50,
    monthlyExpenses: 60000,
    monthlyInvestment: -10000,
    currentCorpus: 200000,
    expectedReturnPct: 4,
    inflationPct: 7,
    withdrawalRatePct: 3.5,
    partTimeIncome: 0,
  });
  assert.equal(fireNegative.reachable, false, "Negative savings + real return < 0 should not reach FIRE");
  assert.equal(fireNegative.negativeRealReturn, true);
  assert.ok(Number.isFinite(fireNegative.fireNumber) && !Number.isNaN(fireNegative.fireNumber));
  assert.ok(Number.isFinite(fireNegative.coastFireNumber) && !Number.isNaN(fireNegative.coastFireNumber));
  assert.ok(Number.isFinite(fireNegative.realReturnPct) && !Number.isNaN(fireNegative.realReturnPct));

  // Test 3: One Change impact calculation
  const oneChange = simulateOneChangeCut(
    {
      currentAge: 28,
      targetAge: 45,
      monthlyExpenses: 50000,
      monthlyInvestment: 30000,
      currentCorpus: 400000,
      expectedReturnPct: 12,
      inflationPct: 6,
      withdrawalRatePct: 3.5,
      partTimeIncome: 0,
    },
    10000,
  );
  assert.ok(oneChange.monthsSaved !== null && oneChange.monthsSaved > 0, "Cutting ₹10k/mo must save months");

  // Test 4: Indian number & DD/MM/YYYY date parsing + PII scrubbing
  assert.equal(parseIndianNumber("₹1,45,000.50"), 145000.5);
  assert.equal(parseIndianNumber("(2,500.00)"), -2500);
  const dt = parseIndianDate("15/08/2026");
  assert.deepEqual(dt, { iso: "2026-08-15", display: "15/08/2026" });

  const scrubbed = scrubPiiForAi(
    "UPI/DR/987654321012/rahul.sharma@okicici/+91-9876543210/MR RAHUL SHARMA/ACCT 123456789012/PAN ABCDE1234F/IFSC HDFC0001234/UID 1234 5678 9012/REF 654321",
  );
  assert.ok(!scrubbed.includes("rahul.sharma@okicici"), "UPI ID must be scrubbed");
  assert.ok(!scrubbed.includes("9876543210"), "+91 phone must be scrubbed");
  assert.ok(!scrubbed.includes("123456789012"), "Account number must be scrubbed");
  assert.ok(!scrubbed.includes("ABCDE1234F"), "PAN must be scrubbed");
  assert.ok(!scrubbed.includes("HDFC0001234"), "IFSC must be scrubbed");
  assert.ok(!scrubbed.includes("1234 5678 9012"), "Aadhaar-like ID must be scrubbed");
  assert.ok(!scrubbed.includes("654321"), "6-digit reference/account number must be scrubbed");

  // Test 5: Sample 6-month statement reconciliation, exclusions, and SIPs
  const sample = generateSampleStatement();
  assert.ok(sample.transactions.length >= 70, "Sample data should have 6 months of transactions");
  const summary = computeStatementSummary(sample.transactions);
  assert.equal(summary.monthCount, 6);
  assert.equal(summary.reconciliation.hasBalanceColumn, true);
  assert.equal(summary.reconciliation.isMatched, true, "Sample balances must reconcile cleanly");
  assert.ok(summary.totalInvestments > 0, "SIPs must count as investments");
  assert.ok(summary.recurringPayments.length > 0, "Recurring subscriptions must be detected");
  assert.ok(summary.unusualSpends.length > 0, "MacBook Air outlier must be flagged");

  // Verify self-transfer and credit card bill are excluded from totalExpenses
  const ccAndSelf = sample.transactions
    .filter((t) => t.category === "Credit Card Bill" || t.category === "Self-Transfer")
    .reduce((s, t) => s + t.debit, 0);
  const rawNonInvDebits = sample.transactions
    .filter((t) => !t.isInvestment)
    .reduce((s, t) => s + t.debit, 0);
  assert.equal(summary.totalExpenses, Math.round(rawNonInvDebits - ccAndSelf));

  // Test 6: Empty file, legacy .xls block, and wrong format handling
  const emptyFile = new File([], "empty.csv", { type: "text/csv" });
  const emptyRes = await parseStatementFile(emptyFile);
  assert.ok(emptyRes.errorMessage && emptyRes.errorMessage.includes("empty"));

  const legacyXlsFile = new File(["dummy"], "statement.xls", { type: "application/vnd.ms-excel" });
  const legacyXlsRes = await parseStatementFile(legacyXlsFile);
  assert.ok(legacyXlsRes.errorMessage && legacyXlsRes.errorMessage.includes("Legacy binary .xls"));

  const wrongFormatFile = new File(["{}"], "statement.json", { type: "application/json" });
  const wrongRes = await parseStatementFile(wrongFormatFile);
  assert.ok(wrongRes.errorMessage && wrongRes.errorMessage.includes("Unsupported file format"));

  // Test 7: Zero-income statement analytics
  const zeroIncomeSummary = computeStatementSummary(
    applyColumnMapping(
      {
        fileName: "zero.csv",
        fileType: "csv",
        headers: ["Date", "Description", "Debit", "Credit"],
        rows: [
          ["Date", "Description", "Debit", "Credit"],
          ["01/11/2026", "SWIGGY FOOD", "500", "0"],
          ["02/11/2026", "UBER RIDE", "350", "0"],
        ],
        suggestedMapping: {
          headerRowIndex: 0,
          dateCol: 0,
          descriptionCol: 1,
          debitCol: 2,
          creditCol: 3,
          amountCol: -1,
          typeCol: -1,
          balanceCol: -1,
        },
      },
      {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: 2,
        creditCol: 3,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
    ),
  );
  assert.equal(zeroIncomeSummary.totalIncome, 0);
  assert.equal(zeroIncomeSummary.netSavings, -850);
  assert.equal(zeroIncomeSummary.savingsRatePct, 0);

  console.log("All Paisa Orbit verification tests passed!");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
