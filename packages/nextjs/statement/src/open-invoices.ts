import { currencyTotals, openInvoicesOf, type InvoiceRow, type Money } from "@invoice-builder/nextjs-invoice/status";

export interface StatementLine {
  id: string;
  createdAt: string;
  status: "issued" | "due-soon" | "overdue";
  /** The invoice's own currency. */
  currency: string;
  /** What is still owed, in the currency's minor units. */
  amount: number;
}

export interface StatementContent {
  invoices: StatementLine[];
  /** One total for each currency, the default currency's first; never added across currencies. */
  balances: Money[];
}

const day = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The open invoices (issued, due soon or overdue; never drafts, paid or void) oldest first, with
 * what is still owed on each, and the totals. With nothing owed, 0 in the default currency.
 */
export function openInvoiceContent(rows: readonly InvoiceRow[], defaultCurrency: string): StatementContent {
  const open = openInvoicesOf(rows).toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return {
    invoices: open.map((row) => ({
      id: row.id,
      createdAt: day(row.createdAt),
      status: row.status as StatementLine["status"],
      currency: row.currency,
      amount: row.balance,
    })),
    balances: currencyTotals(open, defaultCurrency),
  };
}
