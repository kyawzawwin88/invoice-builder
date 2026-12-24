import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { issuesOf } from "@invoice-builder/nextjs-invoice";
import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { EMPTY_VALUES as EMPTY_INVOICE, valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { notFound } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { createInvoiceDetailPage } from "./pages-invoice-detail";
import type { IdParams, PageContext, SearchParams } from "./page-context";
import { createInvoiceListPage } from "./pages-invoice-list";
import { SendInvoiceEmail } from "./send-invoice-email";

/** The owner's invoice with what its edit page shows, or null when the user has no such invoice. */
async function loadInvoiceForEdit({ getCustomerService, getInvoiceService }: PageContext, userId: string, id: string) {
  const invoiceService = await getInvoiceService();
  const invoice = await invoiceService.get(userId, id);
  if (!invoice) {
    return null;
  }
  const lineItems = await invoiceService.lineItems(userId, id);
  const totals = (await invoiceService.totals(userId, id)) ?? undefined;
  const issues = issuesOf(await invoiceService.issuanceCheck(userId, id));
  const customerService = await getCustomerService();
  const customers = await customerService.list(userId, invoice.customerId);
  const contactData = await customerService.getContacts(userId, invoice.customerId);
  return { invoice, lineItems, totals, issues, customers, contactData };
}

/** The invoice pages: list, detail, new and edit. */
export function createInvoicePages(context: PageContext) {
  const { app, auth, sideNav, actions, getCustomerService } = context;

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
    const data = await loadInvoiceForEdit(context, user.userId, id);
    if (!data) {
      notFound();
    }
    const { invoice, lineItems, totals, issues, customers, contactData } = data;
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <h1>Edit invoice</h1>
        <InvoiceEditorWithCustomers
          action={actions.updateInvoice.bind(null, id)}
          addCustomerAction={actions.addCustomerInline}
          initial={invoice}
          initialLineItems={lineItems}
          initialTotals={totals}
          initialIssues={issues}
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

  return { ...createInvoiceListPage(context), ...createInvoiceDetailPage(context), NewInvoicePage, EditInvoicePage };
}
