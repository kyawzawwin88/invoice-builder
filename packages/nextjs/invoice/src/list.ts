import type { InvoiceStatus } from "./status";
import type { InvoiceDoc } from "./store";
import { storedTotals, type InvoiceTotals } from "./totals";

/** One invoice as the invoice list shows it; the customer's name is added by the page that composes both domains. */
export interface InvoiceListRow {
  id: string;
  customerId: string;
  /** Absent until a number is assigned. */
  number?: string;
  /** The issue date when there is one, else the creation date. */
  date: Date;
  status: InvoiceStatus;
  currency: string;
  /** In the invoice currency's minor units. */
  totals: InvoiceTotals;
}

export function listRowOf(doc: InvoiceDoc): InvoiceListRow {
  return {
    id: doc._id.toHexString(),
    customerId: doc.customerId,
    ...(doc.number && { number: doc.number }),
    date: doc.issuedAt ?? doc.createdAt,
    status: doc.status,
    currency: doc.currency,
    totals: storedTotals(doc),
  };
}

/** Newest date first; Array sort is stable, so equal dates keep the store's newest-created-first order. */
export function newestFirst(a: Pick<InvoiceListRow, "date">, b: Pick<InvoiceListRow, "date">): number {
  return b.date.getTime() - a.date.getTime();
}
