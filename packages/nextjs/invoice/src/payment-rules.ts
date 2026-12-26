import type { Payment } from "./payment-store";
import { DAY_MS, dueFlagOf, isDueFlag, OPEN_STATUSES, type InvoiceStatus, type ReadStatus } from "./status";
import type { InvoiceDoc } from "./store";
import { currencyDigits, formatMoney, storedTotals } from "./totals";
import type { ErrorMessage } from "./error-text";

export interface PaymentValues {
  amount: string;
  date: string;
  reference: string;
}

export type PaymentErrors = Partial<Record<keyof PaymentValues, ErrorMessage>>;

export const MAX_REFERENCE_LENGTH = 100;
/** The time zone furthest ahead of UTC, so nobody is refused their own today. */
const FURTHEST_AHEAD_MS = (14 * DAY_MS) / 24;

export const samePayment = (payment: Payment) => (stored: Payment) =>
  stored.amount === payment.amount &&
  stored.date.getTime() === payment.date.getTime() &&
  stored.reference === payment.reference;

export function readPayment(formData: FormData): PaymentValues {
  const text = (name: keyof PaymentValues) => String(formData.get(name) ?? "");
  return { amount: text("amount"), date: text("date"), reference: text("reference") };
}

/** What deciding how much is owed reads from an invoice. */
export type OwedInvoice = Pick<InvoiceDoc, "status" | "totals" | "lineItems" | "payments" | "snapshot" | "currency" | "taxRate">;

/** The issued total: the snapshot's, else the stored or recomputed one. */
export function issuedTotalOf(doc: OwedInvoice): number {
  return storedTotals({ ...doc, ...doc.snapshot }).total;
}

/** What is still owed, in minor units; nothing on an invoice marked paid, also without payments. */
export function remainingBalanceOf(doc: OwedInvoice): number {
  if (doc.status === "paid") {
    return 0;
  }
  return (doc.payments ?? []).reduce((left, { amount }) => left - amount, issuedTotalOf(doc));
}

/**
 * Stored as paid, or a known amount with nothing left to pay. Without stored totals or line items
 * (saved before amounts existed) the total of 0 only means unknown, so the invoice stays open.
 */
export function isSettled(doc: OwedInvoice): boolean {
  const { totals, lineItems } = { ...doc, ...doc.snapshot };
  const known = totals !== undefined || Boolean(lineItems?.length);
  return doc.status === "paid" || (known && remainingBalanceOf(doc) <= 0);
}

/**
 * The one rule for what an invoice shows, derived on every read and never written. Without a due
 * date there is no day to compare, so a stored due-soon or overdue status is kept.
 */
export function invoiceStatusOf(doc: InvoiceDoc, now: Date): ReadStatus {
  if (doc.status === "draft") {
    return { status: "draft" };
  }
  // Before the settled check: a void invoice owes nothing and is not paid either.
  if (doc.status === "void") {
    return { status: "void" };
  }
  if (isSettled(doc)) {
    return { status: "paid", paymentStatus: "paid" };
  }
  const stored = isDueFlag(doc.status) ? doc.status : "issued";
  return {
    status: doc.dueDate ? (dueFlagOf(doc.dueDate, now) ?? "issued") : stored,
    paymentStatus: remainingBalanceOf(doc) < issuedTotalOf(doc) ? "partially-paid" : "unpaid",
  };
}

export const isPayableStatus = (status: InvoiceStatus) => OPEN_STATUSES.includes(status);

/**
 * A plain decimal as whole minor units, without float arithmetic; null for anything else. One too
 * large to hold exactly is `Infinity`: still above any balance, and never to be stored.
 */
export function parseMinorUnits(text: string, digits: number): number | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim());
  const fraction = match?.[2] ?? "";
  if (!match || fraction.length > digits) {
    return null;
  }
  const units = Number(match[1] + fraction.padEnd(digits, "0"));
  return Number.isSafeInteger(units) ? units : Infinity;
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The day as UTC midnight; null unless it is a real `YYYY-MM-DD` day. */
export function parseDay(text: string): Date | null {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && isoDay(date) === text ? date : null;
}

/** Later than today in every time zone, so nobody is refused their own today. */
export const isFutureDay = (date: Date, now: Date) => isoDay(date) > isoDay(new Date(now.getTime() + FURTHEST_AHEAD_MS));

export const amountAboveBalance = (remaining: number, currency: string): ErrorMessage => ({
  key: "amountAboveBalance",
  values: { amount: formatMoney(remaining, currency) },
});

function amountError(amount: number | null, currency: string, remaining: number): ErrorMessage | undefined {
  if (amount === null || amount <= 0) {
    const digits = currencyDigits(currency);
    return digits === 0 ? "amountWhole" : { key: "amountDecimals", values: { digits } };
  }
  return amount > remaining ? amountAboveBalance(remaining, currency) : undefined;
}

function dateError(date: Date | null, issued: Date, now: Date): ErrorMessage | undefined {
  if (!date) {
    return "invalidDate";
  }
  if (isoDay(date) < isoDay(issued)) {
    return "beforeIssue";
  }
  return isFutureDay(date, now) ? "futureDate" : undefined;
}

function referenceError(reference: string): ErrorMessage | undefined {
  if (!reference) {
    return "referenceRequired";
  }
  return reference.length > MAX_REFERENCE_LENGTH ? { key: "referenceLong", values: { max: MAX_REFERENCE_LENGTH } } : undefined;
}

export type PaymentValidation = { ok: true; value: Payment } | { ok: false; errors: PaymentErrors };

/**
 * Checks every field so each shows its own error. An amount above the balance is an error only
 * beside another one: alone, the write refuses it, after it has ruled out a repeated submission.
 */
export function validatePayment(values: PaymentValues, doc: InvoiceDoc, now: Date): PaymentValidation {
  const currency = doc.snapshot?.currency ?? doc.currency;
  const amount = parseMinorUnits(values.amount, currencyDigits(currency));
  const date = parseDay(values.date.trim());
  const reference = values.reference.trim();
  const fields = {
    date: dateError(date, doc.issuedAt ?? doc.createdAt, now),
    reference: referenceError(reference),
  };
  const badAmount = amount === null || amount <= 0;
  if (!badAmount && Number.isSafeInteger(amount) && date && !fields.date && !fields.reference) {
    return { ok: true, value: { amount, date, reference } };
  }
  const errors = { amount: amountError(amount, currency, remainingBalanceOf(doc)), ...fields };
  return { ok: false, errors: Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) };
}
