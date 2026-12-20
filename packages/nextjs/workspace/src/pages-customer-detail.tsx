import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { PortalLinksPanel } from "@invoice-builder/nextjs-client-portal/views";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { workspaceTags } from "@invoice-builder/nextjs-customer";
import {
  CustomerDetail,
  ContactsSection,
  NotesSection,
  TagsSection,
  CustomerForm,
} from "@invoice-builder/nextjs-customer/views";
import { CustomerInvoices, CustomerPaymentInsights } from "@invoice-builder/nextjs-invoice/views";
import { AutopaySection } from "@invoice-builder/nextjs-payments/views";
import { StatementPanel } from "@invoice-builder/nextjs-statement/views";
import { notFound } from "next/navigation";
import type { IdParams, PageContext, SearchParams } from "./page-context";

/** Everything the customer page shows, read for one signed-in user. A missing or foreign customer is a 404. */
async function loadCustomerPage(context: PageContext, userId: string, id: string) {
  const service = await context.getCustomerService();
  const [detail, contactData, internal, summaries] = await Promise.all([
    service.getDetail(userId, id),
    service.getContacts(userId, id),
    service.getNotesAndTags(userId, id),
    service.listSummaries(userId),
  ]);
  if (!detail || !contactData || !internal) {
    notFound();
  }
  // Invoices store the lowercase hex id; the customer lookup accepts either case.
  const key = id.toLowerCase();
  const invoiceService = await context.getInvoiceService();
  const [invoices, insights] = await Promise.all([
    invoiceService.listForCustomer(userId, key),
    invoiceService.paymentInsights(userId, key),
  ]);
  const statementPanel = await (await context.getStatementService()).panel(userId, key);
  const portalLinks = (await (await context.getPortalService()).listLinks(userId, key)) ?? [];
  const { autopay } = context;
  const autopaySection = autopay ? (
    <AutopaySection
      status={await (await context.getPaymentsService()).status(userId, key)}
      setupAction={autopay.beginSetup.bind(null, key)}
      enableAction={autopay.enableAutopay.bind(null, key)}
      disableAction={autopay.disableAutopay.bind(null, key)}
    />
  ) : null;
  return { detail, contactData, internal, summaries, invoices, insights, statementPanel, portalLinks, autopaySection };
}

type CustomerPageData = Awaited<ReturnType<typeof loadCustomerPage>>;

function InternalSections({
  id,
  query,
  contacts,
  internal,
  summaries,
  actions,
}: Readonly<{
  id: string;
  query: Awaited<SearchParams>;
  contacts: CustomerPageData["contactData"]["contacts"];
  internal: CustomerPageData["internal"];
  summaries: CustomerPageData["summaries"];
  actions: PageContext["actions"];
}>) {
  return (
    <>
      <ContactsSection
        contacts={contacts}
        saveAction={actions.saveContact.bind(null, id)}
        removeAction={actions.removeContact.bind(null, id)}
        removeRefused={query.contacts === "refused"}
      />
      <NotesSection
        notes={internal.notes}
        saveAction={actions.saveNote.bind(null, id)}
        removeAction={actions.removeNote.bind(null, id)}
        removeConflict={query.notes === "conflict"}
      />
      <TagsSection
        tags={internal.tags}
        suggestions={workspaceTags(summaries)}
        addAction={actions.addTag.bind(null, id)}
        removeAction={actions.removeTag.bind(null, id)}
        removeConflict={query.tags === "conflict"}
      />
    </>
  );
}

function CustomerPageBody({
  context: { actions, recordsSection, customerSections },
  id,
  query,
  data: { detail, contactData, internal, summaries, invoices, insights, statementPanel, portalLinks, autopaySection },
}: Readonly<{
  context: PageContext;
  id: string;
  query: Awaited<SearchParams>;
  data: CustomerPageData;
}>) {
  const key = id.toLowerCase();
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
    >
      <InternalSections
        id={id}
        query={query}
        contacts={contactData.contacts}
        internal={internal}
        summaries={summaries}
        actions={actions}
      />
      <CustomerPaymentInsights insights={insights} />
      {autopaySection}
      {recordsSection?.(key)}
      {customerSections?.(key)}
      <CustomerInvoices invoices={invoices} currency={detail.values.defaultCurrency} />
      <StatementPanel
        data={statementPanel}
        generateAction={actions.generateStatement.bind(null, id)}
        retryAction={actions.retryStatement.bind(null, id)}
        sendAction={actions.sendStatement.bind(null, id)}
        downloadHref={`/customers/${id}/statement/pdf`}
      />
      <PortalLinksPanel
        links={portalLinks}
        sendAction={actions.sendPortalLink.bind(null, key)}
        revokeAction={actions.revokePortalLink.bind(null, key)}
      />
    </CustomerDetail>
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
