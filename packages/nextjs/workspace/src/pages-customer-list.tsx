import { AppShell, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { buildCustomerList, parseListQuery, visibleCustomers } from "@invoice-builder/nextjs-customer";
import { CustomerList, ExportCustomers } from "@invoice-builder/nextjs-customer/views";
import Link from "next/link";
import type { PageContext, SearchParams } from "./page-context";

/** The customer list page: searched and sorted from the URL, scoped to the signed-in user. */
export function createCustomerListPage({
  app,
  auth,
  sideNav,
  actions,
  getCustomerService,
  getInvoiceService,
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
        />
      </AppShell>
    );
  }

  return { CustomersPage };
}
