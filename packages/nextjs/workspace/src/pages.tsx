import type { ReactNode } from "react";
import { AppShell, SideNav, getApp, type AppId, type NavSection } from "@invoice-builder/nextjs-app-shell";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { currentPortalSession } from "@invoice-builder/nextjs-client-portal";
import { PortalLinkInvalid, PortalLinksPanel, PortalPage as PortalView } from "@invoice-builder/nextjs-client-portal/views";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import {
  buildCustomerList,
  exportHref,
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
  ImportForm,
  SyncPanel,
} from "@invoice-builder/nextjs-customer/views";
import {
  CustomerInvoices,
  CustomerPaymentInsights,
  EMPTY_VALUES as EMPTY_INVOICE,
} from "@invoice-builder/nextjs-invoice/views";
import { AutopaySection } from "@invoice-builder/nextjs-payments/views";
import { StatementPanel } from "@invoice-builder/nextjs-statement/views";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { AutopayActions, WorkspaceActions } from "./actions";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { SendInvoiceEmail } from "./send-invoice-email";
import { createWorkspaceServices } from "./services";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type IdParams = Promise<{ id: string }>;

export interface WorkspacePagesOptions {
  appId: AppId;
  /** The app's own `"use server"` actions: forms must receive server actions, not plain functions. */
  actions: WorkspaceActions;
  signOut: () => Promise<void>;
  /** The app's own `"use server"` autopay actions; an app that passes none shows no autopay section. */
  autopay?: AutopayActions;
  /** App-specific sections shown on the customer page after autopay, such as the app's own billing setup. */
  customerSections?: (customerId: string) => ReactNode;
}

/**
 * Route page bodies shared by every app. Pages compose the customer and invoice domains:
 * neither domain imports the other. An app re-exports each page as its route.
 */
export function createWorkspacePages({ appId, actions, signOut, autopay, customerSections }: WorkspacePagesOptions) {
  const auth = createAuth();
  const app = getApp(appId);
  const { getCustomerService, getInvoiceService, getPaymentsService, getPortalService, getStatementService, getSyncService } =
    createWorkspaceServices(appId);
  // Authenticated pages only: login and register render AppShell without the side navigation.
  const sideNav = (current?: NavSection) => <SideNav current={current} signOut={signOut} />;

  async function DashboardPage() {
    const user = await auth.requireSelectedApp();
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav()}>
        <h1>{app.name} dashboard</h1>
        <p>Signed in as {user.email}</p>
        <p>
          <Link href="/customers">Customers</Link>
        </p>
        <p>
          <Link href="/customers/new">New customer</Link>
        </p>
        <p>
          <Link href="/invoices/new">New invoice</Link>
        </p>
      </AppShell>
    );
  }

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
              <Link href="/customers/new">New customer</Link>
              <Link href="/customers/import">Import customers from CSV</Link>
              <Link href="/customers/sync">Sync with Xero, QuickBooks or HubSpot</Link>
              <a href={exportHref(query)} download>
                Export customers to CSV
              </a>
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
        <ImportForm action={actions.importCustomers} />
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

  async function NewInvoicePage() {
    const user = await auth.requireSession();
    const customers = await (await getCustomerService()).list(user.userId);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <h1>New invoice</h1>
        <InvoiceEditorWithCustomers
          action={actions.createInvoice}
          addCustomerAction={actions.addCustomerInline}
          initial={EMPTY_INVOICE}
          customers={customers}
          submitLabel="Create draft"
        />
      </AppShell>
    );
  }

  async function EditInvoicePage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const invoice = await (await getInvoiceService()).get(user.userId, id);
    if (!invoice) {
      notFound();
    }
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

  /** The client portal: no workspace session, only the portal visitor's own session. */
  async function PortalPage() {
    const session = await currentPortalSession(getPortalService);
    const overview = session ? await (await getPortalService()).overview(session) : null;
    if (!overview) {
      return <PortalLinkInvalid />;
    }
    return <PortalView overview={overview} payAction={actions.payPortalInvoice} signOutAction={actions.signOutOfPortal} />;
  }

  return {
    PortalPage,
    PortalLinkInvalidPage: PortalLinkInvalid,
    DashboardPage,
    CustomersPage,
    ImportCustomersPage,
    SyncCustomersPage,
    NewCustomerPage,
    CustomerDetailPage,
    EditCustomerPage,
    NewInvoicePage,
    EditInvoicePage,
  };
}
