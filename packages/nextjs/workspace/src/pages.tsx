import { AppShell, SideNav, getApp, type AppId, type NavSection } from "@invoice-builder/nextjs-app-shell";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import {
  buildCustomerList,
  parseListQuery,
  visibleCustomers,
} from "@invoice-builder/nextjs-customer";
import {
  CustomerDetail,
  CustomerForm,
  CustomerList,
  EMPTY_VALUES as EMPTY_CUSTOMER,
  ImportForm,
} from "@invoice-builder/nextjs-customer/views";
import {
  CustomerInvoices,
  EMPTY_VALUES as EMPTY_INVOICE,
} from "@invoice-builder/nextjs-invoice/views";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { WorkspaceActions } from "./actions";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { createWorkspaceServices } from "./services";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type IdParams = Promise<{ id: string }>;

export interface WorkspacePagesOptions {
  appId: AppId;
  /** The app's own `"use server"` actions: forms must receive server actions, not plain functions. */
  actions: WorkspaceActions;
  signOut: () => Promise<void>;
}

/**
 * Route page bodies shared by every app. Pages compose the customer and invoice domains:
 * neither domain imports the other. An app re-exports each page as its route.
 */
export function createWorkspacePages({ appId, actions, signOut }: WorkspacePagesOptions) {
  const auth = createAuth();
  const app = getApp(appId);
  const { getCustomerService, getInvoiceService } = createWorkspaceServices(appId);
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
    const [customers, lastInvoices] = await Promise.all([
      getCustomerService().then((service) => service.listSummaries(user.userId)),
      getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
    ]);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>Customers</h1>
        <p>
          <Link href="/customers/new">New customer</Link> ·{" "}
          <Link href="/customers/import">Import customers from CSV</Link>
        </p>
        <CustomerList
          rows={buildCustomerList(customers, lastInvoices, query)}
          total={visibleCustomers(customers, query).length}
          archivedCount={customers.filter((customer) => customer.archived).length}
          query={query}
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
    const detail = await (await getCustomerService()).getDetail(user.userId, id);
    if (!detail) {
      notFound();
    }
    // Invoices store the lowercase hex id; the customer lookup accepts either case.
    const invoices = await (
      await getInvoiceService()
    ).listForCustomer(user.userId, id.toLowerCase());
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <CustomerDetail
          id={id}
          customer={detail.values}
          archived={detail.archived}
          deleteRefused={(await searchParams).delete === "refused"}
          archiveAction={actions.archiveCustomer.bind(null, id)}
          unarchiveAction={actions.unarchiveCustomer.bind(null, id)}
          deleteAction={invoices.length === 0 ? actions.deleteCustomer.bind(null, id) : undefined}
        >
          <CustomerInvoices invoices={invoices} currency={detail.values.defaultCurrency} />
        </CustomerDetail>
      </AppShell>
    );
  }

  async function EditCustomerPage({ params }: Readonly<{ params: IdParams }>) {
    const user = await auth.requireSession();
    const { id } = await params;
    const customer = await (await getCustomerService()).get(user.userId, id);
    if (!customer) {
      notFound();
    }
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>Edit customer</h1>
        <CustomerForm
          action={actions.updateCustomer.bind(null, id)}
          initial={customer}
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
    const customers = await (await getCustomerService()).list(user.userId, invoice.customerId);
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
      </AppShell>
    );
  }

  return {
    DashboardPage,
    CustomersPage,
    ImportCustomersPage,
    NewCustomerPage,
    CustomerDetailPage,
    EditCustomerPage,
    NewInvoicePage,
    EditInvoicePage,
  };
}
