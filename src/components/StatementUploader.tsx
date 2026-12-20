import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { parseIndianDate, parseIndianNumber } from "../lib/indianFormat";
import { ColumnMapping, ParsedRawTable } from "../lib/types";

interface StatementUploaderProps {
  rawTable: ParsedRawTable | null;
  mapping: ColumnMapping | null;
  onFileSelected: (file: File, password?: string) => Promise<void>;
  onLoadSample: () => void;
  onMappingChange: (nextMapping: ColumnMapping) => void;
  onApplyMapping: () => void;
  isParsing: boolean;
  errorMessage: string | null;
  needsPasswordForFile: File | null;
  passwordError: string | null;
  hasTransactions: boolean;
}

export function StatementUploader({
  rawTable,
  mapping,
  onFileSelected,
  onLoadSample,
  onMappingChange,
  onApplyMapping,
  isParsing,
  errorMessage,
  needsPasswordForFile,
  passwordError,
  hasTransactions,
}: StatementUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pdfPassword, setPdfPassword] = useState("");
  const [showMappingEditor, setShowMappingEditor] = useState(false);

  useEffect(() => {
    if (!rawTable) {
      setPdfPassword("");
      setShowMappingEditor(false);
    }
  }, [rawTable]);

  const isSingleAmountMode =
    mapping !== null &&
    mapping.debitCol === -1 &&
    mapping.creditCol === -1 &&
    mapping.amountCol >= 0;

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setPdfPassword("");
      await onFileSelected(file);
      setShowMappingEditor(true);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPdfPassword("");
      await onFileSelected(file);
      setShowMappingEditor(true);
    }
    e.target.value = "";
  };

  const handleUnlockPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!needsPasswordForFile) return;
    const pwd = pdfPassword;
    setPdfPassword("");
    await onFileSelected(needsPasswordForFile, pwd);
    setShowMappingEditor(true);
  };

  const toggleAmountMode = (mode: "split" | "single") => {
    if (!mapping) return;
    if (mode === "single") {
      onMappingChange({
        ...mapping,
        debitCol: -1,
        creditCol: -1,
        amountCol:
          mapping.amountCol >= 0
            ? mapping.amountCol
            : Math.min(2, (rawTable?.headers.length ?? 3) - 1),
      });
    } else {
      onMappingChange({
        ...mapping,
        amountCol: -1,
        typeCol: -1,
        debitCol:
          mapping.debitCol >= 0
            ? mapping.debitCol
            : Math.min(2, (rawTable?.headers.length ?? 3) - 1),
        creditCol:
          mapping.creditCol >= 0
            ? mapping.creditCol
            : Math.min(3, (rawTable?.headers.length ?? 4) - 1),
      });
    }
  };

  const previewRows =
    rawTable && mapping
      ? rawTable.rows.slice(
          mapping.headerRowIndex + 1,
          mapping.headerRowIndex + 6,
        )
      : [];

  return (
    <section
      className="space-y-6"
      aria-label="Bank Statement Upload and Column Mapping"
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`monsoon-card rounded-2xl p-6 md:p-7 transition-colors duration-300 ${
          isDragging ? "border-[#A6445D] dark:border-[#E7DECD]" : ""
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-medium text-[#58111A] dark:text-[#A6445D]">
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Statement Analyser</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#2A1E17]/70 dark:text-[#B8AC99]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#393A10] dark:text-[#62929E]" />
                Browser-only parsing
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
              Drop bank statement
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#2A1E17]/70 dark:text-[#B8AC99]">
              <span>CSV</span>
              <span aria-hidden="true">·</span>
              <span>XLSX</span>
              <span aria-hidden="true">·</span>
              <span>Text PDF</span>
              <span aria-hidden="true">·</span>
              <span>DD/MM/YYYY &amp; INR</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.pdf"
              onChange={handleFileInput}
              className="sr-only"
              id="statement-file-input"
            />
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="btn-3d btn-3d-saffron rounded-xl px-5 py-3 text-sm"
            >
              <Upload className="w-4 h-4" />
              <span>{isParsing ? "Parsing..." : "Upload Statement"}</span>
            </button>

            <button
              type="button"
              disabled={isParsing}
              onClick={() => {
                onLoadSample();
                setShowMappingEditor(false);
              }}
              className="btn-3d btn-3d-surface rounded-xl px-5 py-3 text-sm"
            >
              <Sparkles className="w-4 h-4 text-[#A6445D]" />
              <span>Try sample data</span>
            </button>

            {rawTable && rawTable.rows.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMappingEditor((prev) => !prev)}
                className="btn-3d btn-3d-surface rounded-xl px-4 py-3 text-sm"
              >
                <Columns3 className="w-4 h-4 text-[#62929E]" />
                <span>{showMappingEditor ? "Hide Mapping" : "Column Mapping"}</span>
              </button>
            )}
          </div>
        </div>

        {needsPasswordForFile && (
          <form
            onSubmit={handleUnlockPdf}
            className="mt-5 rounded-xl border border-[#A6445D]/40 bg-[#F3ECE0] dark:bg-[#18110E]/85 p-4 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors duration-300"
          >
            <div className="flex items-center gap-2 text-sm text-[#58111A] dark:text-[#E7DECD] shrink-0 font-medium">
              <Lock className="w-4 h-4 text-[#A6445D]" />
              <span className="truncate max-w-xs">{needsPasswordForFile.name}</span>
            </div>
            <input
              type="password"
              value={pdfPassword}
              onChange={(e) => setPdfPassword(e.target.value)}
              placeholder="PDF password"
              autoComplete="off"
              className="flex-1 rounded-lg bg-[#FAF6F0] dark:bg-[#241A16] border border-[#D2C4AE] dark:border-[#E7DECD]/20 px-3 py-2 text-sm text-[#2A1E17] dark:text-[#E7DECD] placeholder:text-[#2A1E17]/40 dark:placeholder:text-[#B8AC99]/60 focus:outline-none focus:border-[#A6445D]"
              required
            />
            <button
              type="submit"
              disabled={isParsing || !pdfPassword}
              className="btn-3d btn-3d-saffron rounded-lg px-4 py-2 text-sm"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock</span>
            </button>
            {passwordError && (
              <p className="text-xs text-[#6E1E1B] dark:text-[#E07A86]">
                {passwordError}
              </p>
            )}
          </form>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-[#6E1E1B]/40 dark:border-[#A6445D]/45 bg-[#6E1E1B]/10 dark:bg-[#58111A]/25 p-4 flex items-start gap-3 text-sm text-[#2A1E17] dark:text-[#E7DECD]"
          >
            <AlertTriangle className="w-5 h-5 text-[#6E1E1B] dark:text-[#E07A86] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#6E1E1B] dark:text-[#E7DECD]">
                Unable to read statement
              </p>
              <p className="text-[#2A1E17]/85 dark:text-[#B8AC99] mt-0.5 text-xs">
                {errorMessage}
              </p>
            </div>
          </div>
        )}

        {rawTable && hasTransactions && !errorMessage && !showMappingEditor && (
          <div className="mt-5 pt-4 border-t border-[#D2C4AE] dark:border-[#E7DECD]/14 flex flex-wrap items-center justify-between gap-3 text-xs text-[#2A1E17]/75 dark:text-[#B8AC99]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#393A10] dark:text-[#62929E]" />
              <strong className="text-[#142F40] dark:text-[#E7DECD]">
                {rawTable.fileName}
              </strong>
              <span aria-hidden="true">·</span>
              <span>{rawTable.fileType.toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span>Local session</span>
            </div>
            <button
              type="button"
              onClick={() => setShowMappingEditor(true)}
              className="inline-flex items-center gap-1.5 text-[#58111A] dark:text-[#E7DECD] hover:underline font-medium cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5 text-[#A6445D]" />
              <span>Adjust columns</span>
            </button>
          </div>
        )}
      </div>

      {rawTable && mapping && rawTable.rows.length > 0 && showMappingEditor && (
        <div className="monsoon-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#D2C4AE] dark:border-[#E7DECD]/14 pb-4">
            <div className="flex items-center gap-2.5">
              <Columns3 className="w-5 h-5 text-[#A6445D]" />
              <div>
                <h3 className="text-xl font-bold text-[#142F40] dark:text-[#E7DECD] font-display">
                  Column Mapping
                </h3>
                <p className="text-xs text-[#2A1E17]/65 dark:text-[#B8AC99]">
                  Match statement fields below
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F3ECE0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/14">
              <button
                type="button"
                onClick={() => toggleAmountMode("split")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  !isSingleAmountMode
                    ? "bg-[#58111A] dark:bg-[#A6445D] text-[#FAF6F0]"
                    : "text-[#2A1E17]/75 dark:text-[#B8AC99] hover:text-[#142F40] dark:hover:text-[#E7DECD]"
                }`}
              >
                Debit &amp; Credit
              </button>
              <button
                type="button"
                onClick={() => toggleAmountMode("single")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isSingleAmountMode
                    ? "bg-[#58111A] dark:bg-[#A6445D] text-[#FAF6F0]"
                    : "text-[#2A1E17]/75 dark:text-[#B8AC99] hover:text-[#142F40] dark:hover:text-[#E7DECD]"
                }`}
              >
                Amount + Dr/Cr
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="text-[#2A1E17]/80 dark:text-[#B8AC99] font-medium block">
                Header Row
              </span>
              <select
                value={mapping.headerRowIndex}
                onChange={(e) =>
                  onMappingChange({
                    ...mapping,
                    headerRowIndex: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg bg-[#FAF6F0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/20 px-3 py-2 text-sm text-[#2A1E17] dark:text-[#E7DECD] focus:outline-none focus:border-[#A6445D]"
              >
                {rawTable.rows.slice(0, 15).map((r, idx) => (
                  <option key={idx} value={idx}>
                    Row {idx + 1}: {r.slice(0, 3).join(" | ").slice(0, 42)}
                  </option>
                ))}
              </select>
            </label>

            <ColumnSelect
              label="Date Column"
              value={mapping.dateCol}
              headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
              onChange={(val) => onMappingChange({ ...mapping, dateCol: val })}
              allowNone={false}
            />

            <ColumnSelect
              label="Narration"
              value={mapping.descriptionCol}
              headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
              onChange={(val) =>
                onMappingChange({ ...mapping, descriptionCol: val })
              }
              allowNone={false}
            />

            {!isSingleAmountMode ? (
              <>
                <ColumnSelect
                  label="Debit"
                  value={mapping.debitCol}
                  headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
                  onChange={(val) => onMappingChange({ ...mapping, debitCol: val })}
                  allowNone={true}
                />
                <ColumnSelect
                  label="Credit"
                  value={mapping.creditCol}
                  headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
                  onChange={(val) => onMappingChange({ ...mapping, creditCol: val })}
                  allowNone={true}
                />
              </>
            ) : (
              <>
                <ColumnSelect
                  label="Amount"
                  value={mapping.amountCol}
                  headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
                  onChange={(val) => onMappingChange({ ...mapping, amountCol: val })}
                  allowNone={false}
                />
                <ColumnSelect
                  label="Dr / Cr"
                  value={mapping.typeCol}
                  headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
                  onChange={(val) => onMappingChange({ ...mapping, typeCol: val })}
                  allowNone={true}
                />
              </>
            )}

            <ColumnSelect
              label="Closing Balance"
              value={mapping.balanceCol}
              headers={rawTable.rows[mapping.headerRowIndex] ?? rawTable.headers}
              onChange={(val) => onMappingChange({ ...mapping, balanceCol: val })}
              allowNone={true}
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#D2C4AE] dark:border-[#E7DECD]/14 bg-[#F3ECE0]/70 dark:bg-[#18110E]/75">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D2C4AE] dark:border-[#E7DECD]/14 text-[#2A1E17]/70 dark:text-[#B8AC99]">
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Narration</th>
                  <th className="py-2.5 px-3 font-medium text-right">Debit</th>
                  <th className="py-2.5 px-3 font-medium text-right">Credit</th>
                  <th className="py-2.5 px-3 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D2C4AE]/60 dark:divide-[#E7DECD]/8 font-num tabular-nums">
                {previewRows.map((row, idx) => {
                  const dt = parseIndianDate(row[mapping.dateCol]);
                  const desc = row[mapping.descriptionCol] || "—";
                  const debitVal = isSingleAmountMode
                    ? parseIndianNumber(row[mapping.amountCol])
                    : mapping.debitCol >= 0
                      ? parseIndianNumber(row[mapping.debitCol])
                      : 0;
                  const creditVal =
                    !isSingleAmountMode && mapping.creditCol >= 0
                      ? parseIndianNumber(row[mapping.creditCol])
                      : 0;
                  const balVal =
                    mapping.balanceCol >= 0
                      ? parseIndianNumber(row[mapping.balanceCol])
                      : null;

                  return (
                    <tr
                      key={idx}
                      className="text-[#2A1E17] dark:text-[#E7DECD]"
                    >
                      <td className="py-2 px-3 whitespace-nowrap">
                        {dt ? (
                          dt.display
                        ) : (
                          <span className="text-[#6E1E1B] dark:text-[#E07A86]">
                            Invalid
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 max-w-xs truncate">{desc}</td>
                      <td className="py-2 px-3 text-right text-[#6E1E1B] dark:text-[#E07A86]">
                        {debitVal > 0
                          ? `₹${Math.abs(debitVal).toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td className="py-2 px-3 text-right text-[#393A10] dark:text-[#62929E]">
                        {creditVal > 0
                          ? `₹${Math.abs(creditVal).toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {balVal !== null ? `₹${balVal.toLocaleString("en-IN")}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowMappingEditor(false)}
              className="btn-3d btn-3d-surface rounded-xl px-4 py-2.5 text-xs"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyMapping();
                setShowMappingEditor(false);
              }}
              className="btn-3d btn-3d-mint rounded-xl px-5 py-2.5 text-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Apply &amp; Analyse</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

interface ColumnSelectProps {
  label: string;
  value: number;
  headers: string[];
  onChange: (idx: number) => void;
  allowNone: boolean;
}

function ColumnSelect({
  label,
  value,
  headers,
  onChange,
  allowNone,
}: ColumnSelectProps) {
  return (
    <label className="space-y-1.5 text-xs">
      <span className="text-[#2A1E17]/80 dark:text-[#B8AC99] font-medium block">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg bg-[#FAF6F0] dark:bg-[#18110E] border border-[#D2C4AE] dark:border-[#E7DECD]/20 px-3 py-2 text-sm text-[#2A1E17] dark:text-[#E7DECD] focus:outline-none focus:border-[#A6445D]"
      >
        {allowNone && <option value={-1}>Not mapped</option>}
        {headers.map((h, idx) => (
          <option key={idx} value={idx}>
            Col {idx + 1}: {h || `Column ${idx + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}
