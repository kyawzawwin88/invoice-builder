import {
  isPayableStatus,
  issuedTotalOf,
  remainingBalanceOf,
  validatePayment,
  type PaymentErrors,
  type PaymentValues,
} from "./payment-rules";
import type { Payment } from "./payment-store";
import type { InvoiceDoc, InvoiceStore } from "./store";

export type RecordPaymentResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "draft" | "void" | "paid" | "duplicate" }
  | { ok: false; reason: "over-balance"; remaining: number; currency: string }
  | { ok: false; reason: "invalid"; errors: PaymentErrors };

const samePayment = (payment: Payment) => (stored: Payment) =>
  stored.amount === payment.amount &&
  stored.date.getTime() === payment.date.getTime() &&
  stored.reference === payment.reference;

/** Why the write refused, from the invoice as it is now. A repeat is named before "already paid". */
function refusalOf(doc: InvoiceDoc | null, payment: Payment): RecordPaymentResult {
  if (!doc) {
    return { ok: false, reason: "not-found" };
  }
  if (doc.payments?.some(samePayment(payment))) {
    return { ok: false, reason: "duplicate" };
  }
  if (doc.status === "void") {
    return { ok: false, reason: "void" };
  }
  if (!isPayableStatus(doc.status)) {
    return { ok: false, reason: doc.status === "paid" ? "paid" : "draft" };
  }
  const currency = doc.snapshot?.currency ?? doc.currency;
  return { ok: false, reason: "over-balance", remaining: remainingBalanceOf(doc), currency };
}

/** Records a manual payment on the owner's issued, unpaid invoice. */
export async function recordPayment(
  store: InvoiceStore,
  now: () => Date,
  ownerId: string,
  id: string,
  values: PaymentValues,
): Promise<RecordPaymentResult> {
  const doc = await store.findOwned(id, ownerId);
  if (!doc) {
    return { ok: false, reason: "not-found" };
  }
  // A draft has no issue date or balance to check the fields against, and a void one takes nothing.
  if (doc.status === "draft" || doc.status === "void") {
    return { ok: false, reason: doc.status };
  }
  const at = now();
  const checked = validatePayment(values, doc, at);
  if (!checked.ok) {
    return doc.status === "paid" ? { ok: false, reason: "paid" } : { ok: false, reason: "invalid", errors: checked.errors };
  }
  const target = { _id: doc._id, ownerId, total: issuedTotalOf(doc) };
  if (await store.writePayment(target, checked.value, at)) {
    return { ok: true };
  }
  return refusalOf(await store.findOwned(id, ownerId), checked.value);
}
