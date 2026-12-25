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

/** DESIGN.md status tones. Draft, Issued and Void have no DESIGN.md color, so they are neutral. */
export const STATUS_BADGES: Readonly<Record<InvoiceStatus, { label: string; tone: Tone }>> = {
  draft: { label: "Draft", tone: "neutral" },
  issued: { label: "Issued", tone: "neutral" },
  "due-soon": { label: "Due soon", tone: "warning" },
  overdue: { label: "Overdue", tone: "critical" },
  paid: { label: "Paid", tone: "success" },
  void: { label: "Void", tone: "neutral" },
};

/** DESIGN.md has a color only for Paid, so the unsettled payment statuses are neutral. */
export const PAYMENT_BADGES: Readonly<Record<PaymentStatus, { label: string; tone: Tone }>> = {
  unpaid: { label: "Unpaid", tone: "neutral" },
  "partially-paid": { label: "Partially paid", tone: "neutral" },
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
  /** Invoices carry no amounts until issuing exists, so this is 0 for every invoice today. */
  amount: number;
}

export interface Totals {
  outstanding: number;
  overdue: number;
}

/** Issued and unpaid: what a customer still owes. Drafts, paid and void invoices are not open. */
export const OPEN_STATUSES: readonly InvoiceStatus[] = ["issued", "due-soon", "overdue"];

/** The invoices a customer still owes for, in the order given. */
export function openInvoicesOf<Row extends Pick<InvoiceRow, "status">>(rows: readonly Row[]): Row[] {
  return rows.filter((row) => OPEN_STATUSES.includes(row.status));
}

function sum(rows: readonly InvoiceRow[], statuses: readonly InvoiceStatus[]): number {
  return rows.filter((row) => statuses.includes(row.status)).reduce((n, row) => n + row.amount, 0);
}

/** Issued unpaid invoices are outstanding; those past due are also overdue. Drafts count toward neither. */
export function totalsOf(rows: readonly InvoiceRow[]): Totals {
  return {
    outstanding: sum(rows, OPEN_STATUSES),
    overdue: sum(rows, ["overdue"]),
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

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" });
}
