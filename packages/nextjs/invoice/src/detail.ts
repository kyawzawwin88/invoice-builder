import { withoutSources, type StoredLineItem } from "./line-items";
import { invoiceStatusOf, isPayableStatus, remainingBalanceOf } from "./payment-rules";
import type { ReadStatus } from "./status";
import { isDraft, type InvoiceDoc } from "./store";
import { storedTotals, type InvoiceTotals } from "./totals";
import type { FieldValues } from "./validation";
import { voidRefusalOf } from "./void-rules";
import type { VoidRecord } from "./void-store";

/** One invoice as its read-only page shows it; the customer's name is added by the page that composes both domains. */
export interface InvoiceDetailData extends ReadStatus {
  id: string;
  /** Whether the invoice can still be edited or deleted. */
  draft: boolean;
  customerId: string;
  /** The name as issued; absent without a snapshot, when the page looks it up. */
  customerName?: string;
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
  /** Whether the invoice can be voided. */
  voidable: boolean;
  /** Present on a void invoice. */
  voided?: VoidRecord;
  /** What is still owed, in minor units; only on an invoice that takes payments. */
  balanceDue?: number;
  /** Empty for an invoice saved before line items existed. */
  lineItems: StoredLineItem[];
  /** In the invoice currency's minor units. */
  totals: InvoiceTotals;
}

export function detailOf(doc: InvoiceDoc, now: Date): InvoiceDetailData {
  // An issued invoice reads from its snapshot, never from later writes to the draft fields.
  const shown = { ...doc, ...doc.snapshot };
  const balance = isPayableStatus(doc.status) ? remainingBalanceOf(doc) : 0;
  return {
    id: doc._id.toHexString(),
    draft: isDraft(doc),
    voidable: !voidRefusalOf(doc),
    ...invoiceStatusOf(doc, now),
    customerId: shown.customerId,
    ...(doc.snapshot && { customerName: doc.snapshot.customerName }),
    ...(shown.sellerName && { sellerName: shown.sellerName }),
    ...(shown.sellerBillingAddress && { sellerBillingAddress: shown.sellerBillingAddress }),
    ...(doc.number && { number: doc.number }),
    currency: shown.currency,
    paymentTerms: shown.paymentTerms,
    billingAddress: shown.billingAddress,
    taxRate: shown.taxRate ?? null,
    createdAt: doc.createdAt,
    ...(doc.issuedAt && { issuedAt: doc.issuedAt }),
    ...(doc.dueDate && { dueDate: doc.dueDate }),
    ...(doc.paidAt && { paidAt: doc.paidAt }),
    ...(doc.voided && { voided: doc.voided }),
    ...(balance > 0 && { balanceDue: balance }),
    lineItems: withoutSources(shown.lineItems ?? []),
    totals: storedTotals(shown),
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
