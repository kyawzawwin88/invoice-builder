import { AppShell, MetricCard } from "@invoice-builder/nextjs-app-shell";
import { currentPortalSession } from "@invoice-builder/nextjs-client-portal";
import { PortalLinkInvalid, PortalPage as PortalView } from "@invoice-builder/nextjs-client-portal/views";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { EMPTY_VALUES as EMPTY_INVOICE, valuesForCustomer } from "@invoice-builder/nextjs-invoice/views";
import { notFound } from "next/navigation";
import { InvoiceEditorWithCustomers } from "./invoice-editor";
import { createPageContext, type IdParams, type SearchParams, type WorkspacePagesOptions } from "./page-context";
import { createCustomerPages } from "./pages-customer";
import { SendInvoiceEmail } from "./send-invoice-email";

export type { WorkspacePagesOptions } from "./page-context";

/**
 * Route page bodies shared by every app. Pages compose the customer and invoice domains:
 * neither domain imports the other. An app re-exports each page as its route.
 */
export function createWorkspacePages(options: WorkspacePagesOptions) {
  const context = createPageContext(options);
  const { app, auth, sideNav, actions, getCustomerService, getInvoiceService, getPortalService } = context;

  async function DashboardPage() {
    const user = await auth.requireSelectedApp();
    const [customerCount, invoiceCount] = await Promise.all([
      getCustomerService().then((service) => service.countActive(user.userId)),
      getInvoiceService().then((service) => service.count(user.userId)),
    ]);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav()}>
        <h1>{app.name} dashboard</h1>
        <p>Signed in as {user.email}</p>
        <div className="ib-metric-cards">
          <MetricCard
            href="/customers"
            label="Customers"
            value={customerCount}
            action={{ href: "/customers/new", label: "New customer" }}
          />
          {/* No invoice list route exists yet, so the Invoices card opens the new-invoice form. */}
          <MetricCard
            href="/invoices/new"
            label="Invoices"
            value={invoiceCount}
            action={{ href: "/invoices/new", label: "New invoice" }}
          />
        </div>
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
    ...createCustomerPages(context),
    NewInvoicePage,
    EditInvoicePage,
  };
}
