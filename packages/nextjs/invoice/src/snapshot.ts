import type { InvoiceDoc, IssuedSnapshot } from "./store";
import { storedTotals } from "./totals";

/** The snapshot of a draft that passed the issuance check, which is what guarantees the seller and rows. */
export function snapshotOf(doc: InvoiceDoc, customerName: string): IssuedSnapshot {
  return {
    sellerName: doc.sellerName!,
    sellerBillingAddress: doc.sellerBillingAddress!,
    customerId: doc.customerId,
    customerName,
    billingAddress: doc.billingAddress,
    currency: doc.currency,
    paymentTerms: doc.paymentTerms,
    taxRate: doc.taxRate ?? null,
    // Each line keeps its source; whatever shows the snapshot leaves it out.
    lineItems: doc.lineItems!,
    totals: storedTotals(doc),
  };
}
