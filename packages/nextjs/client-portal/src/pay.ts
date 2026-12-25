import { OPEN_STATUSES } from "@invoice-builder/nextjs-invoice/status";
import type { PayResult } from "@invoice-builder/nextjs-payments";
import type { PayOutcome, PortalContext, PortalSession } from "./types";

function refusalOf(result: Exclude<PayResult, { status: "succeeded" }>): PayOutcome {
  if (result.status === "notFound") {
    return { ok: false, notFound: true };
  }
  if (result.status === "rejected") {
    return { ok: false, error: result.error };
  }
  if (result.status === "pending") {
    return { ok: false, error: "processing" };
  }
  return { ok: false, error: "declined" };
}

/** Pays the remaining balance of one open invoice of the session's own customer with a provider token. */
export async function payInvoiceOf(
  { loadSubject, payment }: PortalContext,
  { ownerId, customerId }: PortalSession,
  invoiceId: string,
  setupToken: string,
): Promise<PayOutcome> {
  const subject = await loadSubject(ownerId, customerId);
  const invoice = subject?.invoices.find((row) => row.id === invoiceId);
  if (!subject || !invoice) {
    return { ok: false, notFound: true };
  }
  if (!payment) {
    return { ok: false, error: "unavailable" };
  }
  if (!OPEN_STATUSES.includes(invoice.status)) {
    return { ok: false, error: "notOpen" };
  }
  if (invoice.balance <= 0) {
    return { ok: false, error: "nothingDue" };
  }
  const result = await payment.payInvoice(ownerId, {
    customerId,
    invoiceId,
    amountMinor: invoice.balance,
    currency: invoice.currency,
    setupToken,
  });
  if (result.status !== "succeeded") {
    return refusalOf(result);
  }
  await payment.markPaid(ownerId, invoiceId);
  return { ok: true };
}
