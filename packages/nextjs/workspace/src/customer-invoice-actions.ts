import type { createAuth } from "@invoice-builder/nextjs-auth";
import { recipientFieldName, resolveRecipients, type Recipients } from "@invoice-builder/nextjs-customer";
import type { IssuedEmail } from "@invoice-builder/nextjs-invoice";
import { formatDay, formatMoney } from "@invoice-builder/nextjs-invoice/status";
import { notFound, redirect } from "next/navigation";
import type { createWorkspaceServices } from "./services";

type Auth = ReturnType<typeof createAuth>;
type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;
type PdfInvoice = Extract<IssuedEmail, { ok: true }>["invoice"];

/** `sent` lists who the email went to; `error` says why nothing was sent. */
export type SendInvoiceEmailState = { sent: Recipients } | { error: string } | undefined;

/** The invoice email in words, from the issued values only. */
function invoiceEmail({ number, customerName, sellerName, currency, dueDate, totals }: PdfInvoice) {
  const total = formatMoney(totals.total, currency, "code").replace(/\u00a0/g, " ");
  return {
    subject: `Invoice ${number} for ${customerName}`,
    text: [
      `Hello,`,
      ``,
      `Please find attached invoice ${number} for ${customerName}.`,
      `Invoice total: ${total}`,
      `Due date: ${formatDay(new Date(dueDate))}`,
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

export function createSendInvoiceEmail(auth: Auth, { getCustomerService, getInvoicePdfService, getNotifier }: WorkspaceServices) {
  /**
   * Emails the PDF of an issued invoice to the customer's contacts. Customers, invoices and
   * notifications are separate, so this action reads each and ties them together. The invoice
   * domain decides what may be sent; the form only gives the per-contact To/CC choices, which
   * override the saved defaults for this send.
   */
  async function sendInvoiceEmail(
    invoiceId: string,
    _state: SendInvoiceEmailState,
    formData: FormData,
  ): Promise<SendInvoiceEmailState> {
    const user = await auth.requireSession();
    const email = await (await getInvoicePdfService()).issuedEmail(user.userId, invoiceId);
    if (!email) {
      notFound();
    }
    if (!email.ok) {
      return { error: email.error };
    }
    const customer = await (await getCustomerService()).getContacts(user.userId, email.customerId);
    if (!customer) {
      notFound();
    }
    const chosen = chosenRecipients(customer.contacts, formData);
    const resolved = resolveRecipients(customer.billingEmail, customer.contacts, chosen);
    if (!resolved.ok) {
      return { error: resolved.error };
    }
    try {
      await getNotifier().send({
        ...resolved.recipients,
        ...invoiceEmail(email.invoice),
        attachments: [{ filename: email.filename, contentType: "application/pdf", content: email.pdf.toString("base64") }],
      });
    } catch (error) {
      return { error: error instanceof Error ? error.message : "The email could not be sent" };
    }
    return { sent: resolved.recipients };
  }

  return sendInvoiceEmail;
}
