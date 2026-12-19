import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { notFound } from "next/navigation";
import { archiveCustomer, unarchiveCustomer } from "../../../domains/customer/actions";
import { CustomerDetail } from "../../../domains/customer/detail-view";
import { getCustomerService } from "../../../domains/customer/runtime";
import { auth } from "../../../domains/identity/auth";
import { CustomerInvoices } from "../../../domains/invoice/customer-invoices-view";
import { getInvoiceService } from "../../../domains/invoice/runtime";
import { app } from "../../../domains/multi-currency-billing/entry";
import { deleteCustomer } from "../actions";

export default async function Page({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const user = await auth.requireSession();
  const { id } = await params;
  const detail = await (await getCustomerService()).getDetail(user.userId, id);
  if (!detail) {
    notFound();
  }
  // The page composes the two domains: neither imports the other.
  // Invoices store the lowercase hex id; the customer lookup accepts either case.
  const invoices = await (await getInvoiceService()).listForCustomer(user.userId, id.toLowerCase());
  return (
    <AppShell appId={app.id}>
      <CustomerDetail
        id={id}
        customer={detail.values}
        archived={detail.archived}
        deleteRefused={(await searchParams).delete === "refused"}
        archiveAction={archiveCustomer.bind(null, id)}
        unarchiveAction={unarchiveCustomer.bind(null, id)}
        deleteAction={invoices.length === 0 ? deleteCustomer.bind(null, id) : undefined}
      >
        <CustomerInvoices invoices={invoices} currency={detail.values.defaultCurrency} />
      </CustomerDetail>
    </AppShell>
  );
}
