import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { EMPTY_VALUES as EMPTY_INVOICE, valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { notFound } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import type { IdParams, PageContext, SearchParams } from "./page-context";
import { SendInvoiceEmail } from "./send-invoice-email";

/** The invoice pages: new and edit. */
export function createInvoicePages(context: PageContext) {
  const { app, auth, sideNav, actions, getCustomerService, getInvoiceService } = context;

  async function NewInvoicePage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const customers = await (await getCustomerService()).list(user.userId);
    // `?customer=` comes from a customer's page; an unknown or archived one leaves the form blank.
    const { customer: customerId } = await searchParams;
    const customer = customers.find(({ id }) => id === customerId);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <h1>New invoice</h1>
        <InvoiceEditorWithCustomers
          action={actions.createInvoice}
          addCustomerAction={actions.addCustomerInline}
          initial={customer ? valuesForCustomer(customer) : EMPTY_INVOICE}
          customers={customers}
          submitLabel="Create draft"
        />
      </AppShell>
    );
  }

  async function EditInvoicePage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const invoiceService = await getInvoiceService();
    const invoice = await invoiceService.get(user.userId, id);
    if (!invoice) {
      notFound();
    }
    const lineItems = await invoiceService.lineItems(user.userId, id);
    const totals = (await invoiceService.totals(user.userId, id)) ?? undefined;
    const customerService = await getCustomerService();
    const customers = await customerService.list(user.userId, invoice.customerId);
    const contactData = await customerService.getContacts(user.userId, invoice.customerId);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <h1>Edit invoice</h1>
        <InvoiceEditorWithCustomers
          action={actions.updateInvoice.bind(null, id)}
          addCustomerAction={actions.addCustomerInline}
          initial={invoice}
          initialLineItems={lineItems}
          initialTotals={totals}
          customers={customers}
          submitLabel="Save draft"
        />
        {contactData ? (
          <SendInvoiceEmail
            action={actions.sendInvoiceEmail.bind(null, id)}
            contacts={contactData.contacts}
            billingEmail={contactData.billingEmail}
          />
        ) : null}
      </AppShell>
    );
  }

  return { NewInvoicePage, EditInvoicePage };
}
