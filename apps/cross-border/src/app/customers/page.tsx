import Link from "next/link";
import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { buildCustomerList, parseListQuery, visibleCustomers } from "../../domains/customer/list";
import { CustomerList } from "../../domains/customer/list-view";
import { getCustomerService } from "../../domains/customer/runtime";
import { auth } from "../../domains/identity/auth";
import { getInvoiceService } from "../../domains/invoice/runtime";
import { app } from "../../domains/multi-currency-billing/entry";

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const user = await auth.requireSession();
  const query = parseListQuery(await searchParams);
  // The page composes the two domains: neither imports the other.
  const [customers, lastInvoices] = await Promise.all([
    getCustomerService().then((service) => service.listSummaries(user.userId)),
    getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
  ]);
  return (
    <AppShell appId={app.id}>
      <h1>Customers</h1>
      <p>
        <Link href="/customers/new">New customer</Link>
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
