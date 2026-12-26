import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { issuesOf } from "@invoice-builder/nextjs-invoice";
import { AppShell, GlassButton } from "@invoice-builder/nextjs-app-shell";
import { notFound, redirect } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { PAGE_MESSAGES } from "./messages/pages";
import { createInvoiceDetailPage } from "./pages-invoice-detail";
import type { IdParams, PageContext } from "./page-context";
import { createInvoiceListPage } from "./pages-invoice-list";
import { createNewInvoicePage } from "./pages-invoice-new";
import { selectionProps } from "./record-selection";

/**
 * The owner's draft with what its edit page shows, or null when the user has no such invoice. An
 * invoice that is no longer a draft is sent to its read-only page.
 */
async function loadInvoiceForEdit({ getCustomerService, getInvoiceService, settlementDetails }: PageContext, userId: string, id: string) {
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
  const settlement = settlementDetails ? await invoiceService.settlementValues(userId, id) : undefined;
  const customerService = await getCustomerService();
  const customers = await customerService.list(userId, invoice.customerId);
  return { invoice, lineItems, totals, issues: issuesOf(check), selected, settlement, customers };
}

/** The invoice pages: list, detail, new and edit. */
export function createInvoicePages(context: PageContext) {
  const { app, auth, sideNav, actions, recordSelection, listSelectable, translations } = context;

  async function EditInvoicePage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const data = await loadInvoiceForEdit(context, user.userId, id);
    if (!data) {
      notFound();
    }
    const { invoice, lineItems, totals, issues, selected, settlement, customers } = data;
    const selection = await selectionProps(recordSelection, listSelectable, user.userId, customers, selected);
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <div className="ib-section-head">
          <h1>{t("editInvoice")}</h1>
          <GlassButton href={`/invoices/${id}`}>{t("reviewDraft")}</GlassButton>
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
          // Spread, so an app without it sends the client no such prop at all.
          {...(settlement && { settlement })}
          submitLabel={t("saveDraft")}
        />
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
