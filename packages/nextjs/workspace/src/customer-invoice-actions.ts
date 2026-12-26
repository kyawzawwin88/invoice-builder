import { translateStored, translator, type Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import type { createAuth } from "@invoice-builder/nextjs-auth";
import { CONTACT_ERRORS, problemText, recipientFieldName, resolveRecipients, type Recipients } from "@invoice-builder/nextjs-customer";
import { errorText, type DeliveryReport, type IssuedEmail, type Transmit } from "@invoice-builder/nextjs-invoice";
import { formatDay } from "@invoice-builder/nextjs-invoice/status";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { EMAIL_ERRORS } from "./messages/action-errors";
import { DELIVERY_FAILURES } from "./messages/delivery-failures";
import type { createWorkspaceServices } from "./services";
import { plainMoney, transmitting } from "./transmission";

type Auth = ReturnType<typeof createAuth>;
type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;
type ReadyEmail = Extract<IssuedEmail, { ok: true }>;
type PdfInvoice = ReadyEmail["invoice"];

/** `sent` lists who the email went to; `error` says why nothing was sent. */
export type SendInvoiceEmailState = { sent: Recipients } | { error: string } | undefined;

/** The invoice email in words, from the issued values only. */
function invoiceEmail({ number, customerName, sellerName, currency, dueDate, totals }: PdfInvoice) {
  const total = plainMoney(totals.total, currency);
  return {
    subject: `Invoice ${number} for ${customerName}`,
    text: [
      `Hello,`,
      ``,
      `Please find attached invoice ${number} for ${customerName}.`,
      `Invoice total: ${total}`,
      `Due date: ${formatDay(new Date(dueDate), "en")}`,
      ``,
      sellerName,
    ].join("\n"),
  };
}

/** The per-contact To/CC choices of this send; anything that is not text is ignored. */
function chosenRecipients(contacts: readonly { id: string }[], formData: FormData) {
  const chosen = new Map<string, string>();
  for (const contact of contacts) {
    const value = formData.get(recipientFieldName(contact.id));
    if (typeof value === "string") {
      chosen.set(contact.id, value);
    }
  }
  return chosen;
}

/** The form's key for one send. */
const DELIVERY_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Sends the issued invoice. Everything in the message comes from the issued values and the stored
 * PDF, so every attempt of a delivery sends the same one.
 */
function transmitterOf(getNotifier: WorkspaceServices["getNotifier"], email: ReadyEmail): Transmit {
  return transmitting((recipients, idempotencyKey) =>
    getNotifier().send({
      ...recipients,
      ...invoiceEmail(email.invoice),
      attachments: [{ filename: email.filename, contentType: "application/pdf", content: email.pdf.toString("base64") }],
      idempotencyKey,
    }),
  );
}

/** What the user is told, with the page behind it refreshed to show the delivery. */
async function stateOf(report: DeliveryReport, term: Term): Promise<SendInvoiceEmailState> {
  refresh();
  if (report.status === "sent") {
    return { sent: { to: report.to, cc: report.cc } };
  }
  const language = await getLanguage();
  if ("message" in report) {
    return { error: translateStored(DELIVERY_FAILURES, language, report.message) };
  }
  const t = translator(EMAIL_ERRORS, { language, term });
  if (report.status === "no-retry") {
    return { error: t("noRetry") };
  }
  return { error: t(report.status === "expired" ? "expired" : "inProgress") };
}

/** The owner's invoice as it can be emailed now; another user's invoice is not found. */
async function ownedEmail({ getInvoicePdfService }: WorkspaceServices, userId: string, invoiceId: string) {
  const email = await (await getInvoicePdfService()).issuedEmail(userId, invoiceId);
  if (!email) {
    notFound();
  }
  return email;
}

export function createDeleteCustomer(auth: Auth, { getCustomerService, getInvoiceService }: WorkspaceServices) {
  /**
   * Customers and invoices are separate domains; this action ties them together.
   * A customer with invoices is never hard deleted: the user is sent back to archive it instead.
   */
  async function deleteCustomer(id: string): Promise<never> {
    const user = await auth.requireSession();
    const invoices = await getInvoiceService();
    // Invoices store the lowercase hex id; the customer lookup accepts either case.
    const result = await (
      await getCustomerService()
    ).remove(user.userId, id, () => invoices.hasInvoicesForCustomer(user.userId, id.toLowerCase()));
    if (result === "notFound") {
      notFound();
    }
    if (result === "hasInvoices") {
      redirect(`/customers/${id}?delete=refused`);
    }
    redirect("/customers");
  }

  return deleteCustomer;
}

const localeOf = async (term: Term) => ({ language: await getLanguage(), term });

export function createSendInvoiceEmail(auth: Auth, services: WorkspaceServices, term: Term) {
  const { getCustomerService, getDeliveryService, getNotifier } = services;
  /**
   * Emails the PDF of an issued invoice to the customer's contacts. Customers, invoices and
   * notifications are separate, so this action reads each and ties them together. The invoice
   * domain decides what may be sent; the form only gives the per-contact To/CC choices, which
   * override the saved defaults for this send, and the key that makes a repeated submission one.
   */
  async function sendInvoiceEmail(
    invoiceId: string,
    _state: SendInvoiceEmailState,
    formData: FormData,
  ): Promise<SendInvoiceEmailState> {
    const user = await auth.requireSession();
    const email = await ownedEmail(services, user.userId, invoiceId);
    if (!email.ok) {
      return { error: errorText(email.error, await localeOf(term)) };
    }
    const customer = await (await getCustomerService()).getContacts(user.userId, email.customerId);
    if (!customer) {
      notFound();
    }
    const chosen = chosenRecipients(customer.contacts, formData);
    const resolved = resolveRecipients(customer.billingEmail, customer.contacts, chosen);
    if (!resolved.ok) {
      return { error: problemText(CONTACT_ERRORS, resolved.problem, await localeOf(term)) };
    }
    const key = formData.get("deliveryKey");
    if (typeof key !== "string" || !DELIVERY_KEY.test(key)) {
      return { error: translator(EMAIL_ERRORS, await localeOf(term))("reload") };
    }
    const { to, cc } = resolved.recipients;
    const report = await (
      await getDeliveryService()
    ).send(user.userId, invoiceId.toLowerCase(), { key, to: [...to], cc: [...cc] }, transmitterOf(getNotifier, email));
    return stateOf(report, term);
  }

  return sendInvoiceEmail;
}

export function createRetryInvoiceEmail(auth: Auth, services: WorkspaceServices, term: Term) {
  const { getDeliveryService, getNotifier } = services;
  /** Sends a failed or unconfirmed delivery again, to its stored recipients. */
  async function retryInvoiceEmail(
    invoiceId: string,
    _state: SendInvoiceEmailState,
    formData: FormData,
  ): Promise<SendInvoiceEmailState> {
    const user = await auth.requireSession();
    const email = await ownedEmail(services, user.userId, invoiceId);
    if (!email.ok) {
      return { error: errorText(email.error, await localeOf(term)) };
    }
    const report = await (
      await getDeliveryService()
    ).retry(user.userId, invoiceId.toLowerCase(), String(formData.get("deliveryId")), transmitterOf(getNotifier, email));
    if (!report) {
      notFound();
    }
    return stateOf(report, term);
  }

  return retryInvoiceEmail;
}
