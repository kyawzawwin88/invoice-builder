import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { AppShell, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { EMPTY_VALUES as EMPTY_INVOICE, InvoiceList, valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { filterInvoices, parseInvoiceQuery } from "@invoice-builder/nextjs-invoice";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import type { IdParams, PageContext, SearchParams } from "./page-context";
import { SendInvoiceEmail } from "./send-invoice-email";

/** The invoice pages: list, new and edit. */
export function createInvoicePages(context: PageContext) {
  const { app, auth, sideNav, actions, getCustomerService, getInvoiceService } = context;

  /** The user's invoices in this app, searched and filtered from the URL, newest first; a customer the user no longer lists reads "Unknown customer". */
  async function InvoicesPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const query = parseInvoiceQuery(await searchParams);
    const [invoices, customers] = await Promise.all([
      getInvoiceService().then((service) => service.list(user.userId)),
      getCustomerService().then((service) => service.listSummaries(user.userId)),
    ]);
    const names = new Map(customers.map(({ id, name }) => [id, name]));
    const rows = invoices.map((invoice) => ({ ...invoice, customerName: names.get(invoice.customerId) ?? "Unknown customer" }));
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <InvoiceList
          rows={filterInvoices(rows, query)}
          total={rows.length}
          query={query}
          actions={<ToolbarLink primary render={<Link href="/invoices/new" />}>New invoice</ToolbarLink>}
        />
      </AppShell>
    );
  }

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

  return { InvoicesPage, NewInvoicePage, EditInvoicePage };
}
