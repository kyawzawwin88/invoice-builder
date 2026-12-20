import type { ChargeResult, InvoiceCharge } from "@invoice-builder/nextjs-payments";
import { periodOf, type ScheduleStore } from "./schedule";

export interface AutopayRunSummary {
  succeeded: number;
  failed: number;
  /** Autopay is off for the customer: the schedule is left for the user to invoice by hand. */
  skipped: number;
  /** The provider could not be reached; the same run later finishes it. */
  pending: number;
}

/**
 * Charges every recurring invoice of the owner that has fallen due. A schedule moves to its next
 * period only once its charge is settled, so a run that stops halfway is simply run again: the
 * charge key (schedule id + period) keeps a repeat from charging twice.
 */
export async function runDueAutopay(
  ownerId: string,
  now: Date,
  schedules: ScheduleStore,
  charge: (ownerId: string, request: InvoiceCharge) => Promise<ChargeResult>,
): Promise<AutopayRunSummary> {
  const summary: AutopayRunSummary = { succeeded: 0, failed: 0, skipped: 0, pending: 0 };
  for (const schedule of await schedules.due(ownerId, now)) {
    const result = await charge(ownerId, {
      customerId: schedule.customerId,
      invoiceId: schedule.id,
      period: periodOf(schedule.nextDueAt),
      amountMinor: schedule.amountMinor,
      currency: schedule.currency,
    });
    summary[result.status === "skipped" ? "skipped" : result.status]++;
    if (result.status === "succeeded" || result.status === "failed") {
      await schedules.advance(ownerId, schedule);
    }
  }
  return summary;
}
