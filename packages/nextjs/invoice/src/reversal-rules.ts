import { samePayment } from "./payment-rules";
import type { Payment, PaymentEntry } from "./payment-store";

export const MAX_REVERSAL_REASON_LENGTH = 200;

const isReversal = (entry: PaymentEntry) => entry.amount < 0;

export const isReversed = (entries: readonly PaymentEntry[], { amount, date, reference }: Payment) =>
  entries.some(samePayment({ amount: -amount, date, reference }));

/** Whether Reverse is offered: on a payment that has no reversal, and on nothing else. */
export const isReversible = (entries: readonly PaymentEntry[], entry: PaymentEntry) =>
  !isReversal(entry) && !isReversed(entries, entry);

/** A payment's identity as one form value, which keeps any reference exactly. */
export const paymentKeyOf = ({ amount, date, reference }: Payment) =>
  JSON.stringify([amount, date.toISOString(), reference]);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Reads a submitted key, which is untrusted; null unless it names a possible payment. */
export function parsePaymentKey(text: string): Payment | null {
  const parts = parseJson(text);
  if (!Array.isArray(parts) || parts.length !== 3) {
    return null;
  }
  const [amount, day, reference] = parts as unknown[];
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
    return null;
  }
  if (typeof day !== "string" || typeof reference !== "string") {
    return null;
  }
  const date = new Date(day);
  return Number.isNaN(date.getTime()) ? null : { amount, date, reference };
}
