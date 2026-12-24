import type { ChargeResult, InvoiceCharge } from "@invoice-builder/nextjs-payments";
import { periodOf, type Schedule, type ScheduleStore, type TemplateDefaults } from "./schedule";

export interface AutopayRunSummary {
  succeeded: number;
  failed: number;
  /** Autopay is off for the customer: the schedule is left for the user to invoice by hand. */
  skipped: number;
  /** The provider could not be reached; the same run later finishes it. */
  pending: number;
  /** Invoice drafts made by this run; one already there from an earlier run is not counted. */
  draftsCreated: number;
  /** Templates whose draft could not be made: not charged, and still due. */
  draftsFailed: number;
}

export type Template = Schedule & { defaults: TemplateDefaults };

/** Makes, or finds, the invoice draft of the series' due period. */
export type DraftSeries = (
  ownerId: string,
  series: Template,
) => Promise<{ ok: true; created: boolean } | { ok: false }>;

export function emptySummary(): AutopayRunSummary {
  return { succeeded: 0, failed: 0, skipped: 0, pending: 0, draftsCreated: 0, draftsFailed: 0 };
}

/** True once the series has its draft. A failure is counted, so it does not stop the other series. */
async function draftFor(ownerId: string, series: Template, draft: DraftSeries, summary: AutopayRunSummary) {
  const result = await draft(ownerId, series).catch(() => ({ ok: false as const }));
  if (!result.ok) {
    summary.draftsFailed++;
    return false;
  }
  if (result.created) {
    summary.draftsCreated++;
  }
  return true;
}

/**
 * Drafts and charges every recurring invoice of the owner that has fallen due. A schedule moves to
 * its next period only once its draft exists and its charge is not pending, so a run that stops
 * halfway is simply run again: the series and period keep a repeat from drafting twice, and the
 * charge key (schedule id + period) from charging twice.
 *
 * A template also moves on when autopay is off, because its draft is what the user acts on. A
 * schedule without defaults has no draft, so it stays due until a charge settles.
 */
export async function runDueAutopay(
  ownerId: string,
  now: Date,
  schedules: ScheduleStore,
  charge: (ownerId: string, request: InvoiceCharge) => Promise<ChargeResult>,
  draft: DraftSeries,
): Promise<AutopayRunSummary> {
  const summary = emptySummary();
  for (const schedule of await schedules.due(ownerId, now)) {
    const { defaults } = schedule;
    if (defaults && !(await draftFor(ownerId, { ...schedule, defaults }, draft, summary))) {
      continue;
    }
    const result = await charge(ownerId, {
      customerId: schedule.customerId,
      invoiceId: schedule.id,
      period: periodOf(schedule.nextDueAt),
      amountMinor: schedule.amountMinor,
      currency: schedule.currency,
    });
    summary[result.status === "skipped" ? "skipped" : result.status]++;
    if (result.status === "succeeded" || result.status === "failed" || (result.status === "skipped" && defaults)) {
      await schedules.advance(ownerId, schedule);
    }
  }
  return summary;
}
