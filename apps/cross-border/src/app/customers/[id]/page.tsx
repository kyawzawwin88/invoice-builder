import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { notFound } from "next/navigation";
import { CustomerDetail } from "../../../domains/customer/detail-view";
import { getCustomerService } from "../../../domains/customer/runtime";
import { auth } from "../../../domains/identity/auth";
import { CustomerInvoices } from "../../../domains/invoice/customer-invoices-view";
import { getInvoiceService } from "../../../domains/invoice/runtime";
import { app } from "../../../domains/multi-currency-billing/entry";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const user = await auth.requireSession();
  const { id } = await params;
  const customer = await (await getCustomerService()).get(user.userId, id);
  if (!customer) {
    notFound();
  }
  // The page composes the two domains: neither imports the other.
  // Invoices store the lowercase hex id; the customer lookup accepts either case.
  const invoices = await (await getInvoiceService()).listForCustomer(user.userId, id.toLowerCase());
  return (
    <AppShell appId={app.id}>
      <CustomerDetail id={id} customer={customer}>
        <CustomerInvoices invoices={invoices} currency={customer.defaultCurrency} />
      </CustomerDetail>
    </AppShell>
  );
}
