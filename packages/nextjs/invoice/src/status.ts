export type InvoiceStatus = "draft" | "due-soon" | "overdue" | "paid";
export type Tone = "neutral" | "success" | "warning" | "critical";

/** DESIGN.md status tones. Draft has no DESIGN.md color, so it is neutral. */
export const STATUS_BADGES: Readonly<Record<InvoiceStatus, { label: string; tone: Tone }>> = {
  draft: { label: "Draft", tone: "neutral" },
  "due-soon": { label: "Due soon", tone: "warning" },
  overdue: { label: "Overdue", tone: "critical" },
  paid: { label: "Paid", tone: "success" },
};

/** One invoice of a customer, as the detail page lists it. */
export interface InvoiceRow {
  id: string;
  status: InvoiceStatus;
  createdAt: Date;
  /** Invoices carry no amounts until issuing exists, so this is 0 for every invoice today. */
  amount: number;
}

export interface Totals {
  outstanding: number;
  overdue: number;
}

function sum(rows: readonly InvoiceRow[], statuses: readonly InvoiceStatus[]): number {
  return rows.filter((row) => statuses.includes(row.status)).reduce((n, row) => n + row.amount, 0);
}

/** Issued unpaid invoices are outstanding; those past due are also overdue. Drafts count toward neither. */
export function totalsOf(rows: readonly InvoiceRow[]): Totals {
  return {
    outstanding: sum(rows, ["due-soon", "overdue"]),
    overdue: sum(rows, ["overdue"]),
  };
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("en", { dateStyle: "medium", timeZone: "UTC" });
}
