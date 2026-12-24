import type { StoredLineItem } from "./line-items";
import type { InvoiceDoc } from "./store";
import { storedTotals, type InvoiceTotals } from "./totals";
import type { FieldValues } from "./validation";

/** One invoice as its read-only page shows it; the customer's name is added by the page that composes both domains. */
export interface InvoiceDetailData {
  id: string;
  customerId: string;
  /** Absent on drafts saved without them. */
  sellerName?: string;
  sellerBillingAddress?: string;
  /** Absent until a number is assigned. */
  number?: string;
  currency: string;
  /** Days net. */
  paymentTerms: number;
  billingAddress: string;
  /** Percentage; null when the invoice has no tax rate. */
  taxRate: number | null;
  createdAt: Date;
  issuedAt?: Date;
  dueDate?: Date;
  paidAt?: Date;
  /** Empty for an invoice saved before line items existed. */
  lineItems: StoredLineItem[];
  /** In the invoice currency's minor units. */
  totals: InvoiceTotals;
}

export function detailOf(doc: InvoiceDoc): InvoiceDetailData {
  return {
    id: doc._id.toHexString(),
    customerId: doc.customerId,
    ...(doc.sellerName && { sellerName: doc.sellerName }),
    ...(doc.sellerBillingAddress && { sellerBillingAddress: doc.sellerBillingAddress }),
    ...(doc.number && { number: doc.number }),
    currency: doc.currency,
    paymentTerms: doc.paymentTerms,
    billingAddress: doc.billingAddress,
    taxRate: doc.taxRate ?? null,
    createdAt: doc.createdAt,
    ...(doc.issuedAt && { issuedAt: doc.issuedAt }),
    ...(doc.dueDate && { dueDate: doc.dueDate }),
    ...(doc.paidAt && { paidAt: doc.paidAt }),
    lineItems: doc.lineItems ?? [],
    totals: storedTotals(doc),
  };
}

/** The stored draft's fields as form text. */
export function fieldValuesOf(doc: InvoiceDoc): FieldValues {
  return {
    sellerName: doc.sellerName ?? "",
    sellerBillingAddress: doc.sellerBillingAddress ?? "",
    customerId: doc.customerId,
    currency: doc.currency,
    paymentTerms: String(doc.paymentTerms),
    billingAddress: doc.billingAddress,
    taxRate: doc.taxRate == null ? "" : String(doc.taxRate),
    language: doc.language ?? "",
    reminderSchedule: doc.reminderSchedule ?? "",
  };
}
