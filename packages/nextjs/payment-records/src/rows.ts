import { createHash } from "node:crypto";
import { CURRENCIES } from "@invoice-builder/nextjs-customer/views";
import { currencyDigits, isFutureDay, parseDay, parseMinorUnits } from "@invoice-builder/nextjs-invoice";
import type { ParsedRow } from "./contracts";
import type { DateFormat } from "./fields";

export const MAX_TEXT_LENGTH = 200;

/** What the user chose for one file. */
export interface FileSettings {
  dateFormat: DateFormat;
  /** Used for a blank or unmapped currency. */
  currency: string;
}

/** A valid row, ready to store. `amount` is in the currency's minor units. */
export interface Candidate {
  row: number;
  date: Date;
  amount: number;
  currency: string;
  reference: string;
  payer: string;
  fingerprint: string;
}

export interface SkippedRow {
  row: number;
  reasons: string[];
}

/** The text as a real day in the chosen format, or null. */
export function readDay(text: string, format: DateFormat): Date | null {
  if (format === "YYYY-MM-DD") {
    return parseDay(text);
  }
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!match) {
    return null;
  }
  const [, first, second, year] = match;
  const [day, month] = format === "DD/MM/YYYY" ? [first, second] : [second, first];
  return parseDay(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`);
}

/** Minor units from a dot-decimal amount, commas allowed between groups of three; else the reason. */
export function readAmount(text: string, currency: string): number | string {
  if (/^[-(]/.test(text) || /^[0.,]*0[0.,]*$/.test(text)) {
    return "The amount must be greater than 0";
  }
  const digits = currencyDigits(currency);
  const plain = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text) ? text.replaceAll(",", "") : text;
  const amount = parseMinorUnits(plain, digits);
  if (amount === null) {
    return `The amount must be a number with ${digits === 0 ? "no decimals" : `at most ${digits} decimals`}`;
  }
  return amount === Infinity ? "The amount is too large" : amount;
}

function dateReason(date: Date | null, format: DateFormat, now: Date) {
  if (!date) {
    return `The date is not a real ${format} date`;
  }
  return isFutureDay(date, now) ? "The date cannot be in the future" : undefined;
}

const tooLong = (name: string, value: string) =>
  value.length > MAX_TEXT_LENGTH ? `The ${name} is longer than ${MAX_TEXT_LENGTH} characters` : undefined;

/** One row checked: the record without its fingerprint, or every reason it is skipped. */
function checkRow(cells: ParsedRow, settings: FileSettings, now: Date): Omit<Candidate, "fingerprint"> | SkippedRow {
  const row = Number(cells.row);
  const [reference, payer] = [cells.reference.trim(), cells.payer.trim()];
  const currency = cells.currency.trim().toUpperCase() || settings.currency;
  const supported = (CURRENCIES as readonly string[]).includes(currency);
  const date = readDay(cells.date.trim(), settings.dateFormat);
  // Without a supported currency there is no precision to check the amount against.
  const amount = supported ? readAmount(cells.amount.trim(), currency) : "The currency is not supported";
  const reasons = [
    dateReason(date, settings.dateFormat, now),
    typeof amount === "string" ? amount : undefined,
    tooLong("reference", reference),
    tooLong("payer", payer),
  ].filter((reason) => reason !== undefined);
  return reasons.length > 0 || !date || typeof amount !== "number"
    ? { row, reasons }
    : { row, date, amount, currency, reference, payer };
}

/**
 * Splits a file's rows into records and skipped rows. Identical records are told apart by their
 * occurrence in the file, so both are kept, and the same file always gives the same fingerprints.
 */
export function checkRows(rows: readonly ParsedRow[], settings: FileSettings, now: Date) {
  const seen = new Map<string, number>();
  const records: Candidate[] = [];
  const skipped: SkippedRow[] = [];
  for (const cells of rows) {
    const checked = checkRow(cells, settings, now);
    if ("reasons" in checked) {
      skipped.push(checked);
      continue;
    }
    const { date, amount, currency, reference, payer } = checked;
    const identity = JSON.stringify([date.toISOString(), amount, currency, reference, payer]);
    const occurrence = (seen.get(identity) ?? 0) + 1;
    seen.set(identity, occurrence);
    const fingerprint = createHash("sha256").update(`${identity}#${occurrence}`).digest("hex");
    records.push({ ...checked, fingerprint });
  }
  return { records, skipped };
}
