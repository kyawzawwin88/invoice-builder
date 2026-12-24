import { openInvoicesOf, type InvoiceRow } from "@invoice-builder/nextjs-invoice/status";

export interface StatementLine {
  id: string;
  createdAt: string;
  status: "issued" | "due-soon" | "overdue";
  amount: number;
}

export interface StatementContent {
  invoices: StatementLine[];
  balance: number;
}

const day = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The open invoices (issued, due soon or overdue; never drafts or paid) oldest first, and their
 * total balance. Amounts are 0 until invoice issuing exists, so the balance is 0 today.
 */
export function openInvoiceContent(rows: readonly InvoiceRow[]): StatementContent {
  const invoices = openInvoicesOf(rows)
    .toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((row) => ({
      id: row.id,
      createdAt: day(row.createdAt),
      status: row.status as StatementLine["status"],
      amount: row.amount,
    }));
  return { invoices, balance: invoices.reduce((total, line) => total + line.amount, 0) };
}
