import { formatDate, type Language } from "@invoice-builder/nextjs-app-shell/i18n";
import { STATUS_MESSAGES } from "./messages/status";

export { STATUS_MESSAGES };

export type InvoiceStatus = "draft" | "issued" | "due-soon" | "overdue" | "paid" | "void";
export type Tone = "neutral" | "success" | "warning" | "critical";
/** How much of an issued invoice is paid. A draft has none. */
export type PaymentStatus = "unpaid" | "partially-paid" | "paid";
export type DueFlag = "due-soon" | "overdue";
/** What the invoice list can be filtered by. */
export type StatusFilter = "draft" | "void" | PaymentStatus | DueFlag;

/** An invoice's statuses on the day it is read; `invoiceStatusOf` derives them. */
export interface ReadStatus {
  /** The due-date flag when there is one, else draft, issued, paid or void. */
  status: InvoiceStatus;
  /** Absent on drafts and void invoices. */
  paymentStatus?: PaymentStatus;
}

const LABEL = STATUS_MESSAGES.en;

/** DESIGN.md status tones. Draft, Issued and Void have no DESIGN.md color, so they are neutral. The labels are English; views use `STATUS_MESSAGES`. */
export const STATUS_BADGES: Readonly<Record<InvoiceStatus, { label: string; tone: Tone }>> = {
  draft: { label: LABEL.draft, tone: "neutral" },
  issued: { label: LABEL.issued, tone: "neutral" },
  "due-soon": { label: LABEL["due-soon"], tone: "warning" },
  overdue: { label: LABEL.overdue, tone: "critical" },
  paid: { label: LABEL.paid, tone: "success" },
  void: { label: LABEL.void, tone: "neutral" },
};

/** DESIGN.md has a color only for Paid, so the unsettled payment statuses are neutral. */
export const PAYMENT_BADGES: Readonly<Record<PaymentStatus, { label: string; tone: Tone }>> = {
  unpaid: { label: LABEL.unpaid, tone: "neutral" },
  "partially-paid": { label: LABEL["partially-paid"], tone: "neutral" },
  paid: STATUS_BADGES.paid,
};

export const isDueFlag = (status: InvoiceStatus): status is DueFlag => status === "due-soon" || status === "overdue";

/** One invoice of a customer, as the detail page lists it. */
export interface InvoiceRow extends ReadStatus {
  id: string;
  createdAt: Date;
  /** Absent on drafts and on invoices saved before these dates were recorded. */
  issuedAt?: Date;
  dueDate?: Date;
  /** Whole days past the due date; only on an overdue invoice whose due date is known. */
  daysOverdue?: number;
  /** The invoice's own currency: the issued one once it is issued. */
  currency: string;
  /** In the currency's minor units; 0 when an invoice saved before amounts existed has none. */
  total: number;
  /** What is still owed, in minor units; 0 on any invoice that is not open. */
  balance: number;
}

/** An amount of one currency, in its minor units. */
export interface Money {
  currency: string;
  amount: number;
}

export interface Totals {
  outstanding: Money[];
  overdue: Money[];
}

/** Issued and unpaid: what a customer still owes. Drafts, paid and void invoices are not open. */
export const OPEN_STATUSES: readonly InvoiceStatus[] = ["issued", "due-soon", "overdue"];

/** The invoices a customer still owes for, in the order given. */
export function openInvoicesOf<Row extends Pick<InvoiceRow, "status">>(rows: readonly Row[]): Row[] {
  return rows.filter((row) => OPEN_STATUSES.includes(row.status));
}

/**
 * One total for each currency that is owed, never added across currencies: the default currency
 * first, then by code. When nothing is owed, 0 in the default currency.
 */
export function currencyTotals(
  rows: readonly Pick<InvoiceRow, "currency" | "balance">[],
  defaultCurrency: string,
): Money[] {
  const sums = new Map<string, number>();
  for (const { currency, balance } of rows) {
    sums.set(currency, (sums.get(currency) ?? 0) + balance);
  }
  const rank = (currency: string) => (currency === defaultCurrency ? 0 : 1);
  const owed = [...sums]
    .filter(([, amount]) => amount > 0)
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => rank(a.currency) - rank(b.currency) || a.currency.localeCompare(b.currency));
  return owed.length > 0 ? owed : [{ currency: defaultCurrency, amount: 0 }];
}

/** Open invoices are outstanding; those past due are also overdue. Drafts count toward neither. */
export function totalsOf(rows: readonly InvoiceRow[], defaultCurrency: string): Totals {
  const open = openInvoicesOf(rows);
  return {
    outstanding: currencyTotals(open, defaultCurrency),
    overdue: currencyTotals(
      open.filter((row) => row.status === "overdue"),
      defaultCurrency,
    ),
  };
}

export const DAY_MS = 24 * 60 * 60 * 1000;
const utcDay = (date: Date) => Math.floor(date.getTime() / DAY_MS);
/** An open invoice is due soon on its due date and this many days before it. */
export const DUE_SOON_DAYS = 7;

/** The flag of an open invoice with this due date, in UTC calendar days. */
export function dueFlagOf(dueDate: Date, now: Date): DueFlag | undefined {
  const daysLeft = utcDay(dueDate) - utcDay(now);
  if (daysLeft < 0) {
    return "overdue";
  }
  return daysLeft <= DUE_SOON_DAYS ? "due-soon" : undefined;
}

/** Calendar days (UTC, as dates are shown) from the due date to now; 0 when it is not past. */
export function daysPast(dueDate: Date, now: Date): number {
  return Math.max(0, utcDay(now) - utcDay(dueDate));
}

/** The date `days` UTC calendar days after `from`, at the same time of day. */
export function dueDateOf(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

export { currencyDigits, formatMoney } from "./totals";

/** The UTC day of the date. PDFs, emails and CSV files leave the language out and get English. */
export function formatDay(date: Date, language: Language = "en"): string {
  return formatDate(date, language);
}
