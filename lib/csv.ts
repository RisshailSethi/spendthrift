// Client-side CSV parsing for importing card statements into the spend log.
// Pure functions only, so they can be unit-tested without a browser.
import type { SpendEntry } from "./types";

/** Splits CSV text into rows of cells. Handles quoted cells, escaped quotes, CRLF and a BOM. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const sample = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (sample.match(/;/g)?.length ?? 0) > (sample.match(/,/g)?.length ?? 0) ? ";" : sample.includes("\t") && !sample.includes(",") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

/** "$1,234.56", "(12.00)", "-12", "12.00 CR", "1 234,56" → number, or null. */
export function parseAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (/\bCR$/i.test(s)) {
    negative = !negative;
    s = s.replace(/\s*CR$/i, "");
  }
  s = s.replace(/[$€£\s ]|CAD|USD/gi, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s) || /^\d+,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return negative ? -n : n;
}

export type DateOrder = "ymd" | "mdy" | "dmy";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null;
  return date.toISOString().slice(0, 10);
}

/** Parses common statement date formats into YYYY-MM-DD. Numeric dates use `order` for day/month. */
export function parseDate(raw: string | undefined, order: DateOrder = "ymd"): string | null {
  if (!raw) return null;
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) return order === "dmy" ? iso(+m[3], +m[2], +m[1]) : iso(+m[3], +m[1], +m[2]);
  m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MONTHS.includes(m[1].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*\.?[\s-],?\s*(\d{2,4})$/);
  if (m && MONTHS.includes(m[2].toLowerCase())) return iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  return null;
}

/** Guesses the numeric date order from the values in a column. */
export function guessDateOrder(values: string[]): DateOrder {
  let firstOver12 = false;
  let secondOver12 = false;
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}$/);
    if (!m) continue;
    if (+m[1] > 12) firstOver12 = true;
    if (+m[2] > 12) secondOver12 = true;
  }
  if (firstOver12 && !secondOver12) return "dmy";
  return values.some((v) => /^\d{4}[-/.]/.test(v.trim())) ? "ymd" : "mdy";
}

export interface CsvMapping {
  hasHeader: boolean;
  date: number;
  description: number;
  amount: number;
  /** Optional separate column for credits (payments, refunds). */
  credit: number | null;
  /** How purchases appear in the amount column. */
  purchases: "positive" | "negative";
  dateOrder: DateOrder;
}

/** Picks likely columns from a header row. */
export function guessMapping(rows: string[][]): CsvMapping {
  const header = (rows[0] ?? []).map((h) => h.toLowerCase());
  const hasHeader = header.some((h) => /date|description|amount|merchant|debit|credit/.test(h)) && !header.some((h) => parseAmount(h) !== null && /\d/.test(h));
  const find = (re: RegExp, fallback: number) => {
    const i = header.findIndex((h) => re.test(h));
    return hasHeader && i >= 0 ? i : fallback;
  };
  const date = find(/date/, 0);
  const description = find(/desc|merchant|payee|details|name|memo/, 1);
  const debitCol = header.findIndex((h) => /debit|withdraw/.test(h));
  const creditCol = header.findIndex((h) => /credit|deposit|payment/.test(h) && !/card/.test(h));
  const amount = hasHeader && debitCol >= 0 ? debitCol : find(/amount|amt|value/, 2);
  const body = hasHeader ? rows.slice(1) : rows;
  const amounts = body.map((r) => parseAmount(r[amount])).filter((n): n is number => n !== null);
  const negatives = amounts.filter((n) => n < 0).length;
  return {
    hasHeader,
    date,
    description,
    amount,
    credit: hasHeader && debitCol >= 0 && creditCol >= 0 && creditCol !== debitCol ? creditCol : null,
    purchases: negatives > amounts.length / 2 ? "negative" : "positive",
    dateOrder: guessDateOrder(body.map((r) => r[date] ?? "")),
  };
}

const EXCLUDE_RE = /\b(payment|paiement|pymt|thank you|merci|refund|remboursement|return|reversal|cashback redemption)\b/i;

export interface ImportRow {
  line: number;
  date: string | null;
  description: string;
  /** Positive = purchase, negative = credit (payment / refund). */
  amount: number | null;
  error: string | null;
  isCredit: boolean;
  duplicate: boolean;
  /** Default selection: purchases that aren't duplicates or errors. */
  include: boolean;
}

const dupKey = (date: string, amount: number, description: string | null) =>
  `${date}|${amount.toFixed(2)}|${(description ?? "").trim().toLowerCase().replace(/\s+/g, " ")}`;

/**
 * Applies a mapping to parsed rows and flags credits, payments and
 * duplicates (same date + amount + description, against the card's existing
 * entries and earlier rows in the file).
 */
export function buildImportRows(rows: string[][], mapping: CsvMapping, existing: Pick<SpendEntry, "date" | "amount" | "note">[]): ImportRow[] {
  const seen = new Set(existing.map((e) => dupKey(e.date, e.amount, e.note)));
  const body = mapping.hasHeader ? rows.slice(1) : rows;
  return body.map((r, i) => {
    const line = i + 1 + (mapping.hasHeader ? 1 : 0);
    const date = parseDate(r[mapping.date], mapping.dateOrder);
    const description = (r[mapping.description] ?? "").trim();
    let amount = parseAmount(r[mapping.amount]);
    if (amount !== null && mapping.purchases === "negative") amount = -amount;
    const credit = mapping.credit !== null ? parseAmount(r[mapping.credit]) : null;
    if ((amount === null || amount === 0) && credit) amount = -Math.abs(credit);
    let error: string | null = null;
    if (!date) error = `Couldn't read the date "${r[mapping.date] ?? ""}"`;
    else if (amount === null) error = `Couldn't read the amount "${r[mapping.amount] ?? ""}"`;
    const isCredit = amount !== null && (amount < 0 || EXCLUDE_RE.test(description));
    let duplicate = false;
    if (date && amount !== null) {
      const key = dupKey(date, amount, description);
      duplicate = seen.has(key);
      seen.add(key);
    }
    return { line, date, description, amount, error, isCredit, duplicate, include: !error && !isCredit && !duplicate && amount !== 0 };
  });
}
