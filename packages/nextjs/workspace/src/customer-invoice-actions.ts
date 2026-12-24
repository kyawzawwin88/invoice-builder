import type { createAuth } from "@invoice-builder/nextjs-auth";
import { recipientFieldName, resolveRecipients, type Recipients } from "@invoice-builder/nextjs-customer";
import { notFound, redirect } from "next/navigation";
import type { createWorkspaceServices } from "./services";

type Auth = ReturnType<typeof createAuth>;
type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;

/** `sent` lists who the email went to; `error` says why nothing was sent. */
export type SendInvoiceEmailState = { sent: Recipients } | { error: string } | undefined;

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

export function createSendInvoiceEmail(auth: Auth, { getCustomerService, getInvoiceService, getNotifier }: WorkspaceServices) {
  /**
   * Emails an invoice to the customer's contacts, with the values its page shows. Customers, invoices and notifications are
   * separate, so this action reads each and ties them together. The form's per-contact choices
   * override the saved To/CC defaults for this send only.
   */
  async function sendInvoiceEmail(
    invoiceId: string,
    _state: SendInvoiceEmailState,
    formData: FormData,
  ): Promise<SendInvoiceEmailState> {
    const user = await auth.requireSession();
    const invoice = await (await getInvoiceService()).detail(user.userId, invoiceId);
    const customer = invoice
      ? await (await getCustomerService()).getContacts(user.userId, invoice.customerId)
      : null;
    if (!invoice || !customer) {
      notFound();
    }
    const name = invoice.customerName ?? customer.name;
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
        subject: `Invoice for ${name}`,
        text: invoiceEmailText(name, invoice),
      });
    } catch (error) {
      return { error: error instanceof Error ? error.message : "The email could not be sent" };
    }
    return { sent: resolved.recipients };
  }

  return sendInvoiceEmail;
}
