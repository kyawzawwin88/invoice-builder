export type InvoiceStatus = "draft" | "issued" | "due-soon" | "overdue" | "paid";
export type Tone = "neutral" | "success" | "warning" | "critical";

/** DESIGN.md status tones. Draft and Issued have no DESIGN.md color, so they are neutral. */
export const STATUS_BADGES: Readonly<Record<InvoiceStatus, { label: string; tone: Tone }>> = {
  draft: { label: "Draft", tone: "neutral" },
  issued: { label: "Issued", tone: "neutral" },
  "due-soon": { label: "Due soon", tone: "warning" },
  overdue: { label: "Overdue", tone: "critical" },
  paid: { label: "Paid", tone: "success" },
};

/** One invoice of a customer, as the detail page lists it. */
export interface InvoiceRow {
  id: string;
  status: InvoiceStatus;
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

/** Issued and unpaid: what a customer still owes. Drafts and paid invoices are not open. */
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
