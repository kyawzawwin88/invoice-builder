import type { OpenSample, PaidSample } from "./payment-insights";
import { isSettled } from "./payment-rules";
import { isReversible } from "./reversal-rules";
import type { PaymentRecord } from "./store";

export interface Samples {
  paid: PaidSample[];
  open: OpenSample[];
  /** The latest payment that was not reversed, part payments included. */
  lastPaymentAt?: Date;
}

function latestPaymentOf(records: readonly Omit<PaymentRecord, "customerId">[]): Date | undefined {
  const times = records.flatMap(({ payments = [] }) =>
    payments.filter((entry) => isReversible(payments, entry)).map((entry) => entry.date.getTime()),
  );
  return times.length > 0 ? new Date(times.reduce((latest, time) => Math.max(latest, time))) : undefined;
}

/**
 * Settled by the invoice page's rule is paid, anything else open. Paid invoices need all three dates
 * and open ones a due date; the rest are left out, never guessed.
 */
export function samplesOf(records: readonly Omit<PaymentRecord, "customerId">[]): Samples {
  const samples: Samples = { paid: [], open: [], lastPaymentAt: latestPaymentOf(records) };
  for (const record of records) {
    const { issuedAt, dueDate, paidAt } = record;
    if (!isSettled(record)) {
      if (dueDate) {
        samples.open.push({ dueDate });
      }
    } else if (issuedAt && dueDate && paidAt) {
      samples.paid.push({ issuedAt, dueDate, paidAt });
    }
  }
  return samples;
}
