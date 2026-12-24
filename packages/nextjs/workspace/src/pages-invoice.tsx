import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { issuesOf } from "@invoice-builder/nextjs-invoice";
import { AppShell, GlassButton } from "@invoice-builder/nextjs-app-shell";
import { notFound, redirect } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { createInvoiceDetailPage } from "./pages-invoice-detail";
import type { IdParams, PageContext } from "./page-context";
import { createInvoiceListPage } from "./pages-invoice-list";
import { createNewInvoicePage } from "./pages-invoice-new";
import { selectionProps } from "./record-selection";
import { SendInvoiceEmail } from "./send-invoice-email";

/**
 * The owner's draft with what its edit page shows, or null when the user has no such invoice. An
 * invoice that is no longer a draft is sent to its read-only page.
 */
async function loadInvoiceForEdit({ getCustomerService, getInvoiceService }: PageContext, userId: string, id: string) {
  const invoiceService = await getInvoiceService();
  const invoice = await invoiceService.get(userId, id);
  if (!invoice) {
    return null;
  }
  const check = await invoiceService.issuanceCheck(userId, id);
  if (!check.ok && check.reason === "not-draft") {
    redirect(`/invoices/${id}`);
  }
  const lineItems = await invoiceService.lineItems(userId, id);
  const totals = (await invoiceService.totals(userId, id)) ?? undefined;
  const selected = await invoiceService.selectedRecordIds(userId, id);
  const customerService = await getCustomerService();
  const customers = await customerService.list(userId, invoice.customerId);
  const contactData = await customerService.getContacts(userId, invoice.customerId);
  return { invoice, lineItems, totals, issues: issuesOf(check), selected, customers, contactData };
}

/** The invoice pages: list, detail, new and edit. */
export function createInvoicePages(context: PageContext) {
  const { app, auth, sideNav, actions, recordSelection, listSelectable } = context;

  async function EditInvoicePage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const data = await loadInvoiceForEdit(context, user.userId, id);
    if (!data) {
      notFound();
    }
    const { invoice, lineItems, totals, issues, selected, customers, contactData } = data;
    const selection = await selectionProps(recordSelection, listSelectable, user.userId, customers, selected);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <div className="ib-section-head">
          <h1>Edit invoice</h1>
          <GlassButton href={`/invoices/${id}`}>Review saved draft</GlassButton>
        </div>
        <InvoiceEditorWithCustomers
          action={actions.updateInvoice.bind(null, id)}
          addCustomerAction={actions.addCustomerInline}
          initial={invoice}
          initialLineItems={lineItems}
          initialTotals={totals}
          initialIssues={issues}
          customers={customers}
          selection={selection}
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

  return {
    ...createInvoiceListPage(context),
    ...createInvoiceDetailPage(context),
    ...createNewInvoicePage(context),
    EditInvoicePage,
  };
}
