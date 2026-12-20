import { createAuth } from "@invoice-builder/nextjs-auth";
import { createPortalActions } from "@invoice-builder/nextjs-client-portal";
import {
  buildCustomerList,
  createCustomerActions,
  createSyncActions,
  exportCustomers,
  parseListQuery,
  type StartResult,
  type Recipients,
  recipientFieldName,
  resolveRecipients,
} from "@invoice-builder/nextjs-customer";
import type { RecordActions, RecordKind } from "@invoice-builder/nextjs-customer-records";
import { createInvoiceActions } from "@invoice-builder/nextjs-invoice";
import { createPaymentsActions } from "@invoice-builder/nextjs-payments";
import { createStatementActions } from "@invoice-builder/nextjs-statement";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createWorkspaceServices } from "./services";

/** `sent` lists who the email went to; `error` says why nothing was sent. */
export type SendInvoiceEmailState = { sent: Recipients } | { error: string } | undefined;

type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;

/**
 * Starts a background export of the customers a list URL query shows: the user's own customers,
 * with the list's search, filters and sort. Customers and invoices are separate domains, so the
 * last invoice dates come from the invoice service.
 */
function createCustomerExport(auth: ReturnType<typeof createAuth>, services: WorkspaceServices) {
  return async function startCustomerExport(search: string): Promise<StartResult> {
    const user = await auth.requireSession();
    const query = parseListQuery(Object.fromEntries(new URLSearchParams(search)));
    const [customers, lastInvoices, latePayers] = await Promise.all([
      services.getCustomerService().then((service) => service.listSummaries(user.userId)),
      services.getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
      services.getInvoiceService().then((service) => service.latePayerIds(user.userId)),
    ]);
    const list = buildCustomerList(customers, lastInvoices, query, latePayers);
    return (await services.getCsvJobService()).startExport(user.userId, exportCustomers(list));
  };
}

/** The plain-text body of the invoice email. */
function invoiceEmailText(customerName: string, invoice: { currency: string; paymentTerms: string | number; billingAddress: string }) {
  return [
    `Hello,`,
    ``,
    `Here is your invoice for ${customerName}.`,
    `Currency: ${invoice.currency}`,
    `Payment terms: ${invoice.paymentTerms} days`,
    ``,
    invoice.billingAddress,
  ].join("\n");
}

/**
 * Every customer and invoice action of one app. Plain functions, not server actions: the app
 * re-exports them from its own `"use server"` module.
 */
export function createWorkspaceActions(appId: string) {
  const auth = createAuth();
  const services = createWorkspaceServices(appId);
  const { getCsvJobService, getCustomerService, getInvoiceService, getNotifier, getPortalService, getStatementService, getSyncService } = services;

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

  /**
   * Emails a draft invoice to the customer's contacts. Customers, invoices and notifications are
   * separate, so this action reads each and ties them together. The form's per-contact choices
   * override the saved To/CC defaults for this send only.
   */
  async function sendInvoiceEmail(
    invoiceId: string,
    _state: SendInvoiceEmailState,
    formData: FormData,
  ): Promise<SendInvoiceEmailState> {
    const user = await auth.requireSession();
    const invoice = await (await getInvoiceService()).get(user.userId, invoiceId);
    const customer = invoice
      ? await (await getCustomerService()).getContacts(user.userId, invoice.customerId)
      : null;
    if (!invoice || !customer) {
      notFound();
    }
    const chosen = new Map<string, string>();
    for (const contact of customer.contacts) {
      const value = formData.get(recipientFieldName(contact.id));
      if (typeof value === "string") {
        chosen.set(contact.id, value);
      }
    }
    const resolved = resolveRecipients(customer.billingEmail, customer.contacts, chosen);
    if (!resolved.ok) {
      return { error: resolved.error };
    }
    try {
      await getNotifier().send({
        ...resolved.recipients,
        subject: `Invoice for ${customer.name}`,
        text: invoiceEmailText(customer.name, invoice),
      });
    } catch (error) {
      return { error: error instanceof Error ? error.message : "The email could not be sent" };
    }
    return { sent: resolved.recipients };
  }

  return {
    ...createCustomerActions(getCustomerService, getCsvJobService),
    startCustomerExport: createCustomerExport(auth, services),
    ...createSyncActions(getSyncService, headers, auth),
    ...createStatementActions(getStatementService, auth),
    ...createInvoiceActions(getInvoiceService),
    ...createPortalActions(getPortalService, auth),
    deleteCustomer,
    sendInvoiceEmail,
  };
}

export type WorkspaceActions = ReturnType<typeof createWorkspaceActions>;

/**
 * Saved-card and autopay actions of one app. Kept apart from `createWorkspaceActions`: an app
 * opts in by re-exporting these from its own `"use server"` module and passing them to the pages.
 */
export function createAutopayActions(appId: string) {
  return createPaymentsActions(createWorkspaceServices(appId).getPaymentsService);
}

export type AutopayActions = ReturnType<typeof createAutopayActions>;

/**
 * Save and remove actions for the record kinds one app tracks on a customer. Like autopay, an app
 * opts in by re-exporting these from its own `"use server"` module and passing them to the pages.
 */
export function createCustomerRecordActions(appId: string, kinds: readonly RecordKind[]): RecordActions {
  return createWorkspaceServices(appId).customerRecords(kinds).actions;
}
