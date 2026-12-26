import { AppShell, ToolbarLink } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import { filterInvoices, parseInvoiceQuery } from "@invoice-builder/nextjs-invoice";
import { InvoiceList } from "@invoice-builder/nextjs-invoice/views";
import Link from "next/link";
import { PAGE_MESSAGES } from "./messages/pages";
import type { PageContext, SearchParams } from "./page-context";

/** The invoice list page: searched and filtered from the URL, scoped to the signed-in user. */
export function createInvoiceListPage({ app, auth, sideNav, getCustomerService, getInvoiceService, invoiceListLinks = [], translations, locale }: PageContext) {
  /** The user's invoices in this app, searched and filtered from the URL, newest first; a customer the user no longer lists reads as unknown. */
  async function InvoicesPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const query = parseInvoiceQuery(await searchParams);
    const [invoices, customers] = await Promise.all([
      getInvoiceService().then((service) => service.list(user.userId)),
      getCustomerService().then((service) => service.listSummaries(user.userId)),
    ]);
    const names = new Map(customers.map(({ id, name }) => [id, name]));
    const t = await translations(PAGE_MESSAGES);
    const links = await Promise.all(
      invoiceListLinks.map(async ({ href, label }) => ({ href, label: typeof label === "string" ? label : (await translations(label))("label") })),
    );
    const rows = invoices.map((invoice) => ({ ...invoice, customerName: invoice.customerName ?? names.get(invoice.customerId) ?? t("unknownCustomer") }));
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("invoices")}>
        <InvoiceList
          locale={await locale()}
          rows={filterInvoices(rows, query)}
          total={rows.length}
          query={query}
          actions={
            <>
              <ToolbarLink primary render={<Link href="/invoices/new" />}>{t("newInvoice")}</ToolbarLink>
              {links.map(({ href, label }) => (
                <ToolbarLink key={href} render={<Link href={href} />}>{label}</ToolbarLink>
              ))}
            </>
          }
        />
      </AppShell>
    );
  }

  return { InvoicesPage };
}
