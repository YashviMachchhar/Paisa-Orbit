import Papa from "papaparse";
import { readSheet } from "read-excel-file/universal-single-thread";
import { categorizeByRules, extractMerchantName, isExcludedExpenseCategory, isInvestmentCategory } from "./categorizer";
import { parseIndianDate, parseIndianNumber } from "./indianFormat";
import { ColumnMapping, ParsedRawTable, Transaction } from "./types";

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB client-side safety cap

function detectHeaderRowAndMapping(rows: string[][]): ColumnMapping {
  let headerRowIndex = 0;
  let bestScore = -1;

  const limit = Math.min(rows.length, 25);
  for (let i = 0; i < limit; i++) {
    const joined = rows[i].map((c) => c.toLowerCase()).join(" | ");
    let score = 0;
    if (/date|dt\b/.test(joined)) score += 3;
    if (/narration|particular|description|remark|details/.test(joined)) score += 3;
    if (/debit|withdrawal|dr\b|paid\s*out/.test(joined)) score += 2;
    if (/credit|deposit|cr\b|paid\s*in/.test(joined)) score += 2;
    if (/balance|closing/.test(joined)) score += 2;
    if (/amount/.test(joined)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      headerRowIndex = i;
    }
  }

  const headers = (rows[headerRowIndex] ?? []).map((h) => h.trim().toLowerCase());
  const findCol = (regex: RegExp, exclude?: RegExp): number =>
    headers.findIndex((h) => regex.test(h) && (!exclude || !exclude.test(h)));

  let dateCol = findCol(/\b(txn|transaction|post|value)?\s*date\b|^dt$/);
  if (dateCol === -1) dateCol = findCol(/date/);

  let descriptionCol = findCol(/narration|particular|description|remark|detail|merchant/);
  if (descriptionCol === -1) descriptionCol = headers.length > 1 ? 1 : 0;

  const debitCol = findCol(/debit|withdrawal|withdraw|dr\s*amt|paid\s*out|expense/);
  const creditCol = findCol(/credit|deposit|cr\s*amt|paid\s*in/);
  const amountCol = findCol(/\bamount\b|\bamt\b/, /debit|credit/);
  const typeCol = findCol(/\b(type|dr\/cr|cr\/dr|d\/c)\b/);
  const balanceCol = findCol(/balance|bal\b|closing/);

  return {
    headerRowIndex,
    dateCol: dateCol >= 0 ? dateCol : 0,
    descriptionCol: descriptionCol >= 0 ? descriptionCol : Math.min(1, Math.max(0, headers.length - 1)),
    debitCol,
    creditCol,
    amountCol,
    typeCol,
    balanceCol,
  };
}

function buildParsedTable(
  fileName: string,
  fileType: "csv" | "xlsx" | "pdf",
  rawRows: string[][],
): ParsedRawTable {
  const nonEmptyRows = rawRows
    .map((row) => row.map((cell) => String(cell ?? "").trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (nonEmptyRows.length < 2) {
    return {
      fileName,
      fileType,
      headers: [],
      rows: [],
      suggestedMapping: {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: -1,
        creditCol: -1,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
      errorMessage:
        "This file appears empty or has fewer than two rows. Please upload a valid bank statement.",
    };
  }

  const maxCols = nonEmptyRows.reduce((m, r) => Math.max(m, r.length), 0);
  const normalizedRows = nonEmptyRows.map((row) => {
    const padded = [...row];
    while (padded.length < maxCols) padded.push("");
    return padded;
  });

  const mapping = detectHeaderRowAndMapping(normalizedRows);
  const headerRow = normalizedRows[mapping.headerRowIndex] ?? [];
  const headers = headerRow.map((h, idx) => (h ? h : `Column ${idx + 1}`));

  return {
    fileName,
    fileType,
    headers,
    rows: normalizedRows,
    suggestedMapping: mapping,
  };
}

export async function parseStatementFile(
  file: File,
  password?: string,
): Promise<ParsedRawTable> {
  const name = file.name.toLowerCase();

  if (file.size === 0) {
    return {
      fileName: file.name,
      fileType: "csv",
      headers: [],
      rows: [],
      suggestedMapping: {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: -1,
        creditCol: -1,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
      errorMessage: "The uploaded file is empty (0 bytes).",
    };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      fileName: file.name,
      fileType: "csv",
      headers: [],
      rows: [],
      suggestedMapping: {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: -1,
        creditCol: -1,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
      errorMessage:
        "File exceeds the 25 MB browser safety limit. Please upload a smaller bank statement export.",
    };
  }

  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    const text = await file.text();
    if (!text.trim()) {
      return {
        fileName: file.name,
        fileType: "csv",
        headers: [],
        rows: [],
        suggestedMapping: {
          headerRowIndex: 0,
          dateCol: 0,
          descriptionCol: 1,
          debitCol: -1,
          creditCol: -1,
          amountCol: -1,
          typeCol: -1,
          balanceCol: -1,
        },
        errorMessage: "This CSV file has no content.",
      };
    }
    const result = Papa.parse<string[]>(text, {
      skipEmptyLines: true,
    });
    return buildParsedTable(file.name, "csv", result.data || []);
  }

  if (name.endsWith(".xls") && !name.endsWith(".xlsx")) {
    return {
      fileName: file.name,
      fileType: "xlsx",
      headers: [],
      rows: [],
      suggestedMapping: {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: -1,
        creditCol: -1,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
      errorMessage:
        "Legacy binary .xls files are blocked for security. Please export as .xlsx, .csv, or text-based .pdf from your bank portal.",
    };
  }

  if (name.endsWith(".xlsx")) {
    try {
      const buffer = await file.arrayBuffer();
      const rows = await readSheet(buffer);
      if (!rows || rows.length === 0) {
        return {
          fileName: file.name,
          fileType: "xlsx",
          headers: [],
          rows: [],
          suggestedMapping: {
            headerRowIndex: 0,
            dateCol: 0,
            descriptionCol: 1,
            debitCol: -1,
            creditCol: -1,
            amountCol: -1,
            typeCol: -1,
            balanceCol: -1,
          },
          errorMessage: "This Excel workbook contains no rows.",
        };
      }
      const stringRows = rows.map((r) =>
        r.map((cell) => {
          if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
            const dd = String(cell.getUTCDate()).padStart(2, "0");
            const mm = String(cell.getUTCMonth() + 1).padStart(2, "0");
            const yyyy = cell.getUTCFullYear();
            return `${dd}/${mm}/${yyyy}`;
          }
          if (typeof cell === "number" && cell > 25000 && cell < 80000) {
            const parsed = parseIndianDate(cell);
            return parsed ? parsed.display : String(cell);
          }
          return cell === null || cell === undefined ? "" : String(cell);
        }),
      );
      return buildParsedTable(file.name, "xlsx", stringRows);
    } catch {
      return {
        fileName: file.name,
        fileType: "xlsx",
        headers: [],
        rows: [],
        suggestedMapping: {
          headerRowIndex: 0,
          dateCol: 0,
          descriptionCol: 1,
          debitCol: -1,
          creditCol: -1,
          amountCol: -1,
          typeCol: -1,
          balanceCol: -1,
        },
        errorMessage: "Unable to read this Excel file. Ensure it is a valid .xlsx file.",
      };
    }
  }

  if (name.endsWith(".pdf")) {
    return parsePdfStatement(file, password);
  }

  return {
    fileName: file.name,
    fileType: "csv",
    headers: [],
    rows: [],
    suggestedMapping: {
      headerRowIndex: 0,
      dateCol: 0,
      descriptionCol: 1,
      debitCol: -1,
      creditCol: -1,
      amountCol: -1,
      typeCol: -1,
      balanceCol: -1,
    },
    errorMessage:
      "Unsupported file format. Please upload a CSV, Excel (.xlsx), or text-based PDF bank statement.",
  };
}

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
}

async function parsePdfStatement(file: File, password?: string): Promise<ParsedRawTable> {
  const pdfjsLib = await import("pdfjs-dist");
  const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);

  try {
    const loadingTask = pdfjsLib.getDocument({
      data,
      password: password || undefined,
    });
    const pdf = await loadingTask.promise;

    let totalChars = 0;
    const allLines: PdfTextItem[][] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      const items: PdfTextItem[] = [];
      for (const item of textContent.items) {
        if ("str" in item && item.str.trim().length > 0) {
          const transform = item.transform as number[];
          items.push({
            str: item.str.trim(),
            x: transform[4] ?? 0,
            y: transform[5] ?? 0,
          });
          totalChars += item.str.trim().length;
        }
      }

      // Group items into horizontal rows by Y coordinate (within 4px tolerance)
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const rowsOnPage: PdfTextItem[][] = [];
      for (const item of items) {
        const lastRow = rowsOnPage[rowsOnPage.length - 1];
        if (lastRow && Math.abs(lastRow[0].y - item.y) <= 4) {
          lastRow.push(item);
        } else {
          rowsOnPage.push([item]);
        }
      }
      for (const r of rowsOnPage) {
        r.sort((a, b) => a.x - b.x);
        allLines.push(r);
      }
    }

    if (totalChars < 40) {
      return {
        fileName: file.name,
        fileType: "pdf",
        headers: [],
        rows: [],
        suggestedMapping: {
          headerRowIndex: 0,
          dateCol: 0,
          descriptionCol: 1,
          debitCol: -1,
          creditCol: -1,
          amountCol: -1,
          typeCol: -1,
          balanceCol: -1,
        },
        errorMessage:
          "This PDF appears to be scanned or image-only with no selectable text. Please export a text-based PDF, CSV, or Excel statement from your bank's netbanking portal.",
      };
    }

    // Try extracting structured columns from PDF rows
    const extractedRows = extractRowsFromPdfLines(allLines);
    return buildParsedTable(file.name, "pdf", extractedRows);
  } catch (err: unknown) {
    const errorObj = err as { name?: string; code?: number; message?: string };
    if (errorObj?.name === "PasswordException") {
      return {
        fileName: file.name,
        fileType: "pdf",
        headers: [],
        rows: [],
        suggestedMapping: {
          headerRowIndex: 0,
          dateCol: 0,
          descriptionCol: 1,
          debitCol: -1,
          creditCol: -1,
          amountCol: -1,
          typeCol: -1,
          balanceCol: -1,
        },
        needsPassword: true,
        passwordError:
          errorObj.code === 2
            ? "Incorrect PDF password. Please check and try again."
            : undefined,
      };
    }
    return {
      fileName: file.name,
      fileType: "pdf",
      headers: [],
      rows: [],
      suggestedMapping: {
        headerRowIndex: 0,
        dateCol: 0,
        descriptionCol: 1,
        debitCol: -1,
        creditCol: -1,
        amountCol: -1,
        typeCol: -1,
        balanceCol: -1,
      },
      errorMessage:
        errorObj?.message || "Could not parse this PDF. Please verify the file is a valid statement.",
    };
  }
}

function extractRowsFromPdfLines(lines: PdfTextItem[][]): string[][] {
  const stringLines = lines.map((line) => line.map((item) => item.str));

  // If lines already have consistent tab/column blocks, keep them, and also merge wrapped description lines
  const result: string[][] = [];
  for (const cells of stringLines) {
    if (cells.length === 0) continue;
    const firstDate = parseIndianDate(cells[0]);
    if (firstDate && cells.length >= 3) {
      result.push(cells);
    } else if (/date/i.test(cells[0]) && cells.length >= 3) {
      result.push(cells);
    } else if (
      result.length > 0 &&
      cells.length <= 2 &&
      !/opening|closing|statement|page/i.test(cells.join(" "))
    ) {
      // Append continuation text to previous description if it looks like a wrapped narration
      const prev = result[result.length - 1];
      if (parseIndianDate(prev[0]) && prev.length >= 3) {
        prev[1] = `${prev[1]} ${cells.join(" ")}`.trim();
      }
    } else if (cells.length >= 3) {
      result.push(cells);
    }
  }

  return result.length >= 2 ? result : stringLines;
}

export function applyColumnMapping(
  rawTable: ParsedRawTable,
  mapping: ColumnMapping,
): Transaction[] {
  const transactions: Transaction[] = [];
  const dataRows = rawTable.rows.slice(mapping.headerRowIndex + 1);

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    const dateRaw = row[mapping.dateCol] ?? "";
    const parsedDate = parseIndianDate(dateRaw);
    if (!parsedDate) continue;

    const description = (row[mapping.descriptionCol] ?? "").trim() || "Bank Transaction";
    let debit = 0;
    let credit = 0;

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const rawDebit = mapping.debitCol >= 0 ? parseIndianNumber(row[mapping.debitCol]) : 0;
      const rawCredit = mapping.creditCol >= 0 ? parseIndianNumber(row[mapping.creditCol]) : 0;
      debit = Math.abs(rawDebit);
      credit = Math.abs(rawCredit);
    } else if (mapping.amountCol >= 0) {
      const rawAmt = parseIndianNumber(row[mapping.amountCol]);
      const typeCell = mapping.typeCol >= 0 ? (row[mapping.typeCol] ?? "").toLowerCase() : "";
      if (typeCell.includes("cr") || typeCell.includes("credit") || typeCell.includes("deposit")) {
        credit = Math.abs(rawAmt);
      } else if (typeCell.includes("dr") || typeCell.includes("debit") || typeCell.includes("withdraw")) {
        debit = Math.abs(rawAmt);
      } else if (rawAmt < 0) {
        debit = Math.abs(rawAmt);
      } else {
        // Fallback: infer from narration if no Dr/Cr indicator
        if (/\b(salary|credit|refund|dividend|interest)\b/i.test(description)) {
          credit = Math.abs(rawAmt);
        } else {
          debit = Math.abs(rawAmt);
        }
      }
    }

    if (debit === 0 && credit === 0) continue;

    let balance: number | null = null;
    if (mapping.balanceCol >= 0 && row[mapping.balanceCol]?.trim()) {
      balance = parseIndianNumber(row[mapping.balanceCol]);
    }

    const category = categorizeByRules(description, debit, credit);
    const merchant = extractMerchantName(description);

    transactions.push({
      id: `tx-${i}-${parsedDate.iso}`,
      dateISO: parsedDate.iso,
      displayDate: parsedDate.display,
      description,
      merchant,
      debit,
      credit,
      balance,
      category,
      source: "rule",
      isExcludedExpense: isExcludedExpenseCategory(category),
      isInvestment: isInvestmentCategory(category),
    });
  }

  return transactions;
}
