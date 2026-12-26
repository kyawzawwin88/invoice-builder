import { invoiceStatusOf, issuedTotalOf, remainingBalanceOf } from "./payment-rules";
import { daysPast, OPEN_STATUSES, type InvoiceRow } from "./status";
import type { InvoiceDoc } from "./store";

/** One invoice as customer views list it: an issued one keeps the currency and total it was issued with. */
export function customerRowOf(doc: InvoiceDoc, now: Date): InvoiceRow {
  const read = invoiceStatusOf(doc, now);
  return {
    id: doc._id.toHexString(),
    ...read,
    createdAt: doc.createdAt,
    ...(doc.issuedAt && { issuedAt: doc.issuedAt }),
    ...(doc.dueDate && { dueDate: doc.dueDate }),
    ...(doc.dueDate && read.status === "overdue" && { daysOverdue: daysPast(doc.dueDate, now) }),
    currency: doc.snapshot?.currency ?? doc.currency,
    total: issuedTotalOf(doc),
    balance: OPEN_STATUSES.includes(read.status) ? Math.max(0, remainingBalanceOf(doc)) : 0,
  };
}

/** Rows grouped by the customer each invoice belongs to: the issued one, else the draft field's. */
export function rowsByCustomer(docs: readonly InvoiceDoc[], now: Date): Map<string, InvoiceRow[]> {
  const groups = new Map<string, InvoiceRow[]>();
  for (const doc of docs) {
    const customerId = doc.snapshot?.customerId ?? doc.customerId;
    const rows = groups.get(customerId) ?? [];
    rows.push(customerRowOf(doc, now));
    groups.set(customerId, rows);
  }
  return groups;
}
