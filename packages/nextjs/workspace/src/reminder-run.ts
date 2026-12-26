import { resolveRecipients } from "@invoice-builder/nextjs-customer";
import type { ReminderCandidate, ReminderDelivery, ReminderNotice } from "@invoice-builder/nextjs-invoice";
import { formatDay } from "@invoice-builder/nextjs-invoice/status";
import type { WorkspaceServices } from "./services";
import { plainMoney, transmitting } from "./transmission";

export const REMINDER_RUN_PATH = "/api/webhooks/reminder-run";

/** Counts only: nothing about a customer, a recipient or a provider leaves the run. */
export interface ReminderRunSummary {
  sent: number;
  failed: number;
  unconfirmed: number;
  /** No longer due, or nobody valid to email. */
  skipped: number;
  /** An earlier or concurrent run stored this reminder. */
  alreadyHandled: number;
  /** Another email of the invoice is being sent; a later run today sends the reminder. */
  busy: number;
  /** Threw before a reminder was stored, so delivering the run again can still send it. */
  errors: number;
}

type Outcome = keyof ReminderRunSummary;
type Services = Pick<WorkspaceServices, "getReminderService" | "getCustomerService" | "getDeliveryService" | "getNotifier">;

function reminderEmail({ number, dueDate, balance, currency, sellerName }: ReminderNotice, customerName: string) {
  return {
    subject: `Payment reminder for invoice ${number}`,
    text: [
      `Hello,`,
      ``,
      `This is a reminder about invoice ${number} for ${customerName}.`,
      `Balance due: ${plainMoney(balance, currency)}`,
      `Due date: ${formatDay(dueDate, "en")}`,
      ``,
      sellerName,
    ].join("\n"),
  };
}

function outcomeOf({ fresh, report }: ReminderDelivery): Outcome {
  if (report.status === "busy") {
    return "busy";
  }
  if (!fresh) {
    return "alreadyHandled";
  }
  return report.status === "sent" || report.status === "failed" ? report.status : "unconfirmed";
}

/** Sends one candidate's reminder, if it is still due, using only its owner's data. */
async function remind(services: Services, { ownerId, invoiceId }: ReminderCandidate): Promise<Outcome> {
  // Resolved before anything is stored: a missing email setting must not use up the reminder.
  const notifier = services.getNotifier();
  const deliveries = await services.getDeliveryService();
  const customers = await services.getCustomerService();
  const notice = await (await services.getReminderService()).notice(ownerId, invoiceId);
  if (!notice) {
    return "skipped";
  }
  const customer = await customers.getContacts(ownerId, notice.customerId);
  if (!customer) {
    return "skipped";
  }
  const resolved = resolveRecipients(customer.billingEmail, customer.contacts, new Map());
  // A customer without contacts falls back to its billing email, which old records can lack.
  if (!resolved.ok || !resolved.recipients.to.every(Boolean)) {
    return "skipped";
  }
  const message = reminderEmail(notice, notice.customerName ?? customer.name);
  const transmit = transmitting((recipients, idempotencyKey) => notifier.send({ ...recipients, ...message, idempotencyKey }));
  const { to, cc } = resolved.recipients;
  return outcomeOf(await deliveries.sendReminder(ownerId, invoiceId, { day: notice.day, to: [...to], cc: [...cc] }, transmit));
}

/**
 * What the scheduled trigger runs: every invoice of this app whose reminder day is today, one at a
 * time, so one failure does not stop the others. `ok` is false only when delivering again can help.
 */
export function createReminderRun(services: Services) {
  return async function run(): Promise<ReminderRunSummary & { ok: boolean }> {
    const summary: ReminderRunSummary = { sent: 0, failed: 0, unconfirmed: 0, skipped: 0, alreadyHandled: 0, busy: 0, errors: 0 };
    for (const candidate of await (await services.getReminderService()).candidates()) {
      try {
        summary[await remind(services, candidate)]++;
      } catch {
        // Not logged: the error can carry recipients or customer data.
        summary.errors++;
      }
    }
    return { ok: summary.errors === 0, ...summary };
  };
}
