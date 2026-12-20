export function parseIndianNumber(raw: string | number | null | undefined): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (!raw) return 0;

  let text = String(raw).trim();
  if (!text || text === "-" || text === "--" || text.toLowerCase() === "nil") {
    return 0;
  }

  let isNegative = false;
  if (/^\(.*\)$/.test(text)) {
    isNegative = true;
    text = text.slice(1, -1);
  }
  if (/^-/.test(text) || /\bDR\b/i.test(text)) {
    isNegative = true;
  }

  const cleaned = text
    .replace(/₹|Rs\.?|INR|CR|DR/gi, "")
    .replace(/,/g, "")
    .replace(/\s+/g, "")
    .replace(/[^\d.-]/g, "");

  if (!cleaned || cleaned === "-" || cleaned === ".") {
    return 0;
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return isNegative ? -Math.abs(parsed) : parsed;
}

export function formatINR(amount: number, compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);

  if (compact) {
    if (abs >= 1e7) {
      return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    }
    if (abs >= 1e5) {
      return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
    }
    if (abs >= 1e3) {
      return `${sign}₹${(abs / 1e3).toFixed(1)} K`;
    }
  }

  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

export function formatINRPrecise(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  return `${sign}₹${abs.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function buildDateResult(year: number, month: number, day: number): { iso: string; display: string } | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    iso: `${year}-${mm}-${dd}`,
    display: `${dd}/${mm}/${year}`,
  };
}

export function parseIndianDate(raw: string | number | null | undefined): { iso: string; display: string } | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === "number" && raw > 25000 && raw < 80000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const dt = new Date(excelEpoch.getTime() + raw * 86400000);
    return buildDateResult(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s.*|T.*)?$/);
  if (isoMatch) {
    return buildDateResult(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (also YY)
  const dmyMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/);
  if (dmyMatch) {
    let year = Number(dmyMatch[3]);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    if (month > 12 && day <= 12) {
      return buildDateResult(year, day, month);
    }
    return buildDateResult(year, month, day);
  }

  // DD MMM YYYY or DD-MMM-YYYY or DD MMM YY (e.g. 15 Jul 2026 or 15-Jul-26)
  const dMonYMatch = text.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{2,4})$/);
  if (dMonYMatch) {
    const day = Number(dMonYMatch[1]);
    const month = MONTH_MAP[dMonYMatch[2].toLowerCase()];
    let year = Number(dMonYMatch[3]);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    if (month) {
      return buildDateResult(year, month, day);
    }
  }

  return null;
}

export function scrubPiiForAi(description: string): string {
  return description
    // UPI handles / emails e.g. rahul.sharma@okicici
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g, "[UPI_ID]")
    // Indian mobile numbers (+91 / 91 / 0 prefix or bare 10 digits starting 6-9)
    .replace(/(?:\+?91[-\s]?|0)?\b[6-9]\d{9}\b/g, "[PHONE]")
    // Aadhaar-like 12-digit grouped numbers (e.g. 1234 5678 9012 or 1234-5678-9012)
    .replace(/\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, "[ID_NO]")
    // Indian PAN numbers (e.g. ABCDE1234F)
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[PAN]")
    // IFSC codes (e.g. HDFC0001234)
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, "[IFSC]")
    // Numeric account / reference / card numbers (6 to 18 digits)
    .replace(/\b\d{6,18}\b/g, "[REF_NO]")
    // Masked account numbers like XXXX1234 or **5678
    .replace(/\b[Xx*]{2,}\d{3,6}\b/g, "[ACCT]")
    // Salutations + names
    .replace(/\b(?:MR|MRS|MS|DR|SHRI|SMT|MISS)\.?\s+[A-Za-z]+(?:\s+[A-Za-z]+){0,2}/gi, "[NAME]")
    // Common NEFT/IMPS/UPI person-to-person tags if followed by uppercase names
    .replace(/\b(TO|FROM)\s+[A-Z]{2,}(?:\s+[A-Z]{2,}){1,2}\b/g, "$1 [NAME]")
    .replace(/\s{2,}/g, " ")
    .trim();
}
