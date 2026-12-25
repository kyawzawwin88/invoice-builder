import type { ErrorMessage } from "./error-text";
import { issuedTotalOf, samePayment } from "./payment-rules";
import { validateReason } from "./reason";
import { isReversed, MAX_REVERSAL_REASON_LENGTH, parsePaymentKey } from "./reversal-rules";
import type { InvoiceStore } from "./store";

export type ReversalResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "already-reversed" }
  | { ok: false; reason: "invalid"; error: ErrorMessage };

const NOT_FOUND: ReversalResult = { ok: false, reason: "not-found" };
const ALREADY_REVERSED: ReversalResult = { ok: false, reason: "already-reversed" };

/** Reverses one payment on the owner's invoice. `key` names the payment and is untrusted. */
export async function reversePayment(
  store: InvoiceStore,
  now: () => Date,
  ownerId: string,
  id: string,
  key: string,
  reason: string,
): Promise<ReversalResult> {
  const doc = await store.findOwned(id, ownerId);
  const payment = parsePaymentKey(key);
  if (!doc || !payment || !doc.payments?.some(samePayment(payment))) {
    return NOT_FOUND;
  }
  if (isReversed(doc.payments, payment)) {
    return ALREADY_REVERSED;
  }
  const checked = validateReason(reason, MAX_REVERSAL_REASON_LENGTH);
  if (!checked.ok) {
    return { ok: false, reason: "invalid", error: checked.error };
  }
  const target = { _id: doc._id, ownerId, total: issuedTotalOf(doc) };
  if (await store.writeReversal(target, payment, checked.value, now())) {
    return { ok: true };
  }
  // Something changed between the read and the write; say what, from the invoice as it is now.
  const entries = (await store.findOwned(id, ownerId))?.payments;
  if (!entries?.some(samePayment(payment))) {
    return NOT_FOUND;
  }
  if (!isReversed(entries, payment)) {
    throw new Error("The payment could not be reversed");
  }
  return ALREADY_REVERSED;
}
