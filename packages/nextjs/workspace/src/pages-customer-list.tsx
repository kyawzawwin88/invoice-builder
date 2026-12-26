import { AppShell, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { buildCustomerList, countLatePayers, parseListQuery, visibleCustomers } from "@invoice-builder/nextjs-customer";
import { CustomerList, ExportCustomers } from "@invoice-builder/nextjs-customer/views";
import Link from "next/link";
import { PAGE_MESSAGES } from "./messages/pages";
import { outstandingByCustomer } from "./outstanding";
import type { PageContext, SearchParams } from "./page-context";

/** The customer list page: searched and sorted from the URL, scoped to the signed-in user. */
export function createCustomerListPage({
  app,
  auth,
  sideNav,
  actions,
  getCustomerService,
  getInvoiceService,
  translations,
  locale,
}: PageContext) {
  async function CustomersPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const query = parseListQuery(await searchParams);
    const [customers, lastInvoices, latePayers, openRows] = await Promise.all([
      getCustomerService().then((service) => service.listSummaries(user.userId)),
      getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
      getInvoiceService().then((service) => service.latePayerIds(user.userId)),
      getInvoiceService().then((service) => service.openRowsByCustomer(user.userId)),
    ]);
    const outstanding = outstandingByCustomer(customers, openRows);
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <CustomerList
          locale={await locale()}
          actions={
            <>
              <ToolbarLink primary render={<Link href="/customers/new" />}>{t("newCustomer")}</ToolbarLink>
              <ToolbarLink render={<Link href="/customers/import" />}>{t("importFromCsv")}</ToolbarLink>
              <ExportCustomers start={actions.startCustomerExport} status={actions.csvJobStatus} query={query} />
            </>
          }
          rows={buildCustomerList(customers, lastInvoices, query, latePayers, outstanding)}
          total={visibleCustomers(customers, query).length}
          archivedCount={customers.filter((customer) => customer.archived).length}
          lateCount={countLatePayers(customers, query, latePayers)}
          query={query}
        />
      </AppShell>
    );
  }

  return { CustomersPage };
}
