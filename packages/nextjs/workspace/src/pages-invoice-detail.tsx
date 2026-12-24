import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { InvoiceDetail } from "@invoice-builder/nextjs-invoice/views";
import { notFound } from "next/navigation";
import type { IdParams, PageContext } from "./page-context";
import { SendInvoiceEmail } from "./send-invoice-email";

/** The read-only invoice page, scoped to the signed-in user. */
export function createInvoiceDetailPage({ app, auth, sideNav, actions, getCustomerService, getInvoiceService }: PageContext) {
  async function InvoiceDetailPage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const invoice = await (await getInvoiceService()).detail(user.userId, id);
    if (!invoice) {
      notFound();
    }
    // The lookup includes archived customers; without one there is nobody to email.
    const customer = await (await getCustomerService()).getContacts(user.userId, invoice.customerId);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <InvoiceDetail invoice={invoice} customerName={customer?.name ?? "Unknown customer"}>
          {customer ? (
            <SendInvoiceEmail
              action={actions.sendInvoiceEmail.bind(null, id)}
              contacts={customer.contacts}
              billingEmail={customer.billingEmail}
            />
          ) : null}
        </InvoiceDetail>
      </AppShell>
    );
  }

  return { InvoiceDetailPage };
}
