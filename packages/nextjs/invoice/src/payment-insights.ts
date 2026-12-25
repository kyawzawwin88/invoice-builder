/** Paid invoices needed before the metrics mean anything. */
export const MIN_PAID_INVOICES = 3;
/** A customer paying on time less often than this is a late payer. */
export const LATE_ON_TIME_RATE = 0.5;
/** An open invoice this many days past due makes a late payer on its own. */
export const SEVERELY_OVERDUE_DAYS = 30;

const DAY_MS = 86_400_000;

/** A fully paid invoice that carries all three dates; invoices missing one never reach this rule. */
export interface PaidSample {
  issuedAt: Date;
  dueDate: Date;
  paidAt: Date;
}

/** An issued, unpaid invoice's due date. */
export interface OpenSample {
  dueDate: Date;
}

export type PaymentInsights =
  | { enough: false; paidCount: number; latePayer: boolean }
  | {
      enough: true;
      paidCount: number;
      averageDaysToPay: number;
      /** 0 to 1. */
      onTimeRate: number;
      lateCount: number;
      lastPaidAt: Date;
      latePayer: boolean;
    };

/** UTC calendar day number, so time of day never changes a day count. */
function dayOf(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS);
}

/**
 * The payment rule. Days to pay is paid minus issue date in UTC days; on time means paid on or
 * before the due date. The last payment is `lastPaymentAt`, else the latest paid date. A late payer has enough data and an on-time rate below the limit, or an
 * open invoice more than the limit of days past due.
 */
export function paymentInsightsOf(
  paid: readonly PaidSample[],
  open: readonly OpenSample[],
  now: Date,
  lastPaymentAt?: Date,
): PaymentInsights {
  const severelyOverdue = open.some((invoice) => dayOf(now) - dayOf(invoice.dueDate) > SEVERELY_OVERDUE_DAYS);
  if (paid.length < MIN_PAID_INVOICES) {
    return { enough: false, paidCount: paid.length, latePayer: severelyOverdue };
  }
  const days = paid.reduce((total, invoice) => total + dayOf(invoice.paidAt) - dayOf(invoice.issuedAt), 0);
  const onTime = paid.filter((invoice) => dayOf(invoice.paidAt) <= dayOf(invoice.dueDate)).length;
  const onTimeRate = onTime / paid.length;
  return {
    enough: true,
    paidCount: paid.length,
    averageDaysToPay: days / paid.length,
    onTimeRate,
    lateCount: paid.length - onTime,
    lastPaidAt: lastPaymentAt ?? new Date(Math.max(...paid.map((invoice) => invoice.paidAt.getTime()))),
    latePayer: onTimeRate < LATE_ON_TIME_RATE || severelyOverdue,
  };
}
