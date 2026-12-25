import { isSettled } from "./payment-rules";
import { validateReason } from "./reason";
import { OPEN_STATUSES } from "./status";
import type { InvoiceDoc } from "./store";

export const MAX_VOID_REASON_LENGTH = 500;

export type VoidRefusal = "draft" | "void" | "paid" | "has-payments";

/** Why the invoice cannot be voided; undefined when it can. */
export function voidRefusalOf(doc: InvoiceDoc): VoidRefusal | undefined {
  if (doc.status === "void") {
    return "void";
  }
  if (doc.payments?.length) {
    return "has-payments";
  }
  // Also an open stored status with a known total of zero, which shows as paid.
  if (doc.status !== "draft" && isSettled(doc)) {
    return "paid";
  }
  return OPEN_STATUSES.includes(doc.status) ? undefined : "draft";
}

export const validateVoidReason = (text: string) => validateReason(text, MAX_VOID_REASON_LENGTH);
