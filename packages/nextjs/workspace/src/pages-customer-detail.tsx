import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { workspaceTags } from "@invoice-builder/nextjs-customer";
import {
  CustomerDetail,
  NotesSection,
  TagsSection,
  CustomerForm,
} from "@invoice-builder/nextjs-customer/views";
import { CustomerPaymentInsights } from "@invoice-builder/nextjs-invoice/views";
import { AutopaySection } from "@invoice-builder/nextjs-payments/views";
import { notFound } from "next/navigation";
import { customerDetailTabs, defaultDetailTab, loadCustomerPage, type CustomerPageData } from "./customer-detail-tabs";
import type { IdParams, PageContext, SearchParams } from "./page-context";

function CustomerPageBody({
  context: { actions, recordsSection, customerSections },
  id,
  query,
  data,
}: Readonly<{
  context: PageContext;
  id: string;
  query: Awaited<SearchParams>;
  data: CustomerPageData;
}>) {
  const { detail, invoices } = data;
  return (
    <CustomerDetail
      id={id}
      customer={detail.values}
      taxIdCheck={detail.taxIdCheck}
      archived={detail.archived}
      limitReached={query.limit === "reached"}
      deleteRefused={query.delete === "refused"}
      archiveAction={actions.archiveCustomer.bind(null, id)}
      unarchiveAction={actions.unarchiveCustomer.bind(null, id)}
      deleteAction={invoices.length === 0 ? actions.deleteCustomer.bind(null, id) : undefined}
      tabs={customerDetailTabs({ id, actions, recordsSection, customerSections, data, query })}
      defaultTab={defaultDetailTab(query)}
    />
  );
}

/** The tab contents of the edit page: notes, tags, and the payment sections. A missing notes record is a 404. */
async function loadEditSections(context: PageContext, userId: string, id: string) {
  const service = await context.getCustomerService();
  const [internal, summaries] = await Promise.all([
    service.getNotesAndTags(userId, id),
    service.listSummaries(userId),
  ]);
  if (!internal) {
    notFound();
  }
  const key = id.toLowerCase();
  const insights = await (await context.getInvoiceService()).paymentInsights(userId, key);
  const { actions, autopay } = context;
  const autopaySection = autopay ? (
    <AutopaySection
      status={await (await context.getPaymentsService()).status(userId, key)}
      setupAction={autopay.beginSetup.bind(null, key)}
      enableAction={autopay.enableAutopay.bind(null, key)}
      resumeAction={autopay.resumeAutopay.bind(null, key)}
      disableAction={autopay.disableAutopay.bind(null, key)}
    />
  ) : null;
  return {
    recurring: context.customerSections?.(key),
    notes: (
      <NotesSection
        notes={internal.notes}
        saveAction={actions.saveNote.bind(null, id)}
        removeAction={actions.removeNote.bind(null, id)}
      />
    ),
    tags: (
      <TagsSection
        tags={internal.tags}
        suggestions={workspaceTags(summaries)}
        addAction={actions.addTag.bind(null, id)}
        removeAction={actions.removeTag.bind(null, id)}
      />
    ),
    payment: (
      <>
        <CustomerPaymentInsights insights={insights} />
        {autopaySection}
      </>
    ),
  };
}

/** The customer detail and edit pages. */
export function createCustomerDetailPages(context: PageContext) {
  const { app, auth, sideNav, actions, getCustomerService } = context;

  async function CustomerDetailPage({
    params,
    searchParams,
  }: Readonly<{ params: IdParams; searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const data = await loadCustomerPage(context, user.userId, id);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <CustomerPageBody context={context} id={id} query={await searchParams} data={data} />
      </AppShell>
    );
  }

  async function EditCustomerPage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const customer = await (await getCustomerService()).getDetail(user.userId, id);
    if (!customer) {
      notFound();
    }
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>Edit customer</h1>
        <CustomerForm
          action={actions.updateCustomer.bind(null, id)}
          initial={customer.values}
          taxIdCheck={customer.taxIdCheck}
          submitLabel="Save customer"
          sections={await loadEditSections(context, user.userId, id)}
        />
      </AppShell>
    );
  }

  return { CustomerDetailPage, EditCustomerPage };
}
