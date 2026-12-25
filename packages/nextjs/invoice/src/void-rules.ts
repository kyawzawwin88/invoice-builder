import { isSettled } from "./payment-rules";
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

export type ReasonValidation = { ok: true; value: string } | { ok: false; error: string };

/** The reason as stored: trimmed, with each line break a form sends counted as one character. */
export function validateVoidReason(text: string): ReasonValidation {
  const value = text.replaceAll("\r\n", "\n").trim();
  if (!value) {
    return { ok: false, error: "Reason is required" };
  }
  if (value.length > MAX_VOID_REASON_LENGTH) {
    return { ok: false, error: `Reason must be at most ${MAX_VOID_REASON_LENGTH} characters` };
  }
  return { ok: true, value };
}
