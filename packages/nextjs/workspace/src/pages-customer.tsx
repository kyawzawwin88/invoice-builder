import { AppShell, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { PortalLinksPanel } from "@invoice-builder/nextjs-client-portal/views";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import {
  buildCustomerList,
  parseListQuery,
  visibleCustomers,
  workspaceTags,
} from "@invoice-builder/nextjs-customer";
import {
  CustomerDetail,
  ContactsSection,
  NotesSection,
  TagsSection,
  CustomerForm,
  CustomerList,
  EMPTY_VALUES as EMPTY_CUSTOMER,
  ExportCustomers,
  ImportForm,
  SyncPanel,
} from "@invoice-builder/nextjs-customer/views";
import { CustomerInvoices, CustomerPaymentInsights } from "@invoice-builder/nextjs-invoice/views";
import { AutopaySection } from "@invoice-builder/nextjs-payments/views";
import { StatementPanel } from "@invoice-builder/nextjs-statement/views";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { IdParams, PageContext, SearchParams } from "./page-context";

/** The customer pages: list, import, sync, create, detail and edit. */
export function createCustomerPages({
  app,
  auth,
  sideNav,
  actions,
  autopay,
  recordsSection,
  customerSections,
  getCustomerService,
  getInvoiceService,
  getPaymentsService,
  getPortalService,
  getStatementService,
  getSyncService,
}: PageContext) {
  async function CustomersPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const query = parseListQuery(await searchParams);
    const [customers, lastInvoices, latePayers] = await Promise.all([
      getCustomerService().then((service) => service.listSummaries(user.userId)),
      getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
      getInvoiceService().then((service) => service.latePayerIds(user.userId)),
    ]);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <CustomerList
          actions={
            <>
              <ToolbarLink render={<Link href="/customers/new" />}>New customer</ToolbarLink>
              <ToolbarLink render={<Link href="/customers/import" />}>Import customers from CSV</ToolbarLink>
              <ToolbarLink render={<Link href="/customers/sync" />}>Sync with Xero, QuickBooks or HubSpot</ToolbarLink>
              <ExportCustomers start={actions.startCustomerExport} status={actions.csvJobStatus} query={query} />
            </>
          }
          rows={buildCustomerList(customers, lastInvoices, query, latePayers)}
          total={visibleCustomers(customers, query).length}
          archivedCount={customers.filter((customer) => customer.archived).length}
          query={query}
          tags={workspaceTags(customers)}
        />
      </AppShell>
    );
  }

  async function ImportCustomersPage() {
    await auth.requireSession();
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>Import customers</h1>
        <ImportForm action={actions.importCustomers} status={actions.csvJobStatus} />
      </AppShell>
    );
  }

  async function SyncCustomersPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { provider, notice, problem } = await searchParams;
    const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>Sync customers</h1>
        <SyncPanel
          providers={await (await getSyncService()).overview(user.userId)}
          actions={{
            connect: actions.connectProvider,
            disconnect: actions.disconnectProvider,
            saveMapping: actions.saveSyncMapping,
            sync: actions.syncProvider,
          }}
          provider={text(provider)}
          notice={text(notice)}
          problem={text(problem)}
        />
      </AppShell>
    );
  }

  async function NewCustomerPage() {
    await auth.requireSession();
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>New customer</h1>
        <CustomerForm
          action={actions.createCustomer}
          initial={EMPTY_CUSTOMER}
          submitLabel="Create customer"
        />
      </AppShell>
    );
  }

  async function CustomerDetailPage({
    params,
    searchParams,
  }: Readonly<{ params: IdParams; searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const service = await getCustomerService();
    const [detail, contactData, internal, summaries] = await Promise.all([
      service.getDetail(user.userId, id),
      service.getContacts(user.userId, id),
      service.getNotesAndTags(user.userId, id),
      service.listSummaries(user.userId),
    ]);
    if (!detail || !contactData || !internal) {
      notFound();
    }
    const query = await searchParams;
    // Invoices store the lowercase hex id; the customer lookup accepts either case.
    const invoiceService = await getInvoiceService();
    const [invoices, insights] = await Promise.all([
      invoiceService.listForCustomer(user.userId, id.toLowerCase()),
      invoiceService.paymentInsights(user.userId, id.toLowerCase()),
    ]);
    const statementPanel = await (await getStatementService()).panel(user.userId, id.toLowerCase());
    const portalLinks = (await (await getPortalService()).listLinks(user.userId, id.toLowerCase())) ?? [];
    const autopaySection = autopay ? (
      <AutopaySection
        status={await (await getPaymentsService()).status(user.userId, id.toLowerCase())}
        setupAction={autopay.beginSetup.bind(null, id.toLowerCase())}
        enableAction={autopay.enableAutopay.bind(null, id.toLowerCase())}
        disableAction={autopay.disableAutopay.bind(null, id.toLowerCase())}
      />
    ) : null;
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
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
          <ContactsSection
            contacts={contactData.contacts}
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
          <CustomerPaymentInsights insights={insights} />
          {autopaySection}
          {recordsSection?.(id.toLowerCase())}
          {customerSections?.(id.toLowerCase())}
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
            sendAction={actions.sendPortalLink.bind(null, id.toLowerCase())}
            revokeAction={actions.revokePortalLink.bind(null, id.toLowerCase())}
          />
        </CustomerDetail>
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
        />
      </AppShell>
    );
  }

  return {
    CustomersPage,
    ImportCustomersPage,
    SyncCustomersPage,
    NewCustomerPage,
    CustomerDetailPage,
    EditCustomerPage,
  };
}
