import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { notFound } from "next/navigation";
import { getCustomerService } from "../../../../domains/customer/runtime";
import { auth } from "../../../../domains/identity/auth";
import { updateInvoice } from "../../../../domains/invoice/actions";
import { getInvoiceService } from "../../../../domains/invoice/runtime";
import { app } from "../../../../domains/multi-currency-billing/entry";
import { InvoiceEditorWithCustomers } from "../../invoice-editor";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const user = await auth.requireSession();
  const { id } = await params;
  const invoice = await (await getInvoiceService()).get(user.userId, id);
  if (!invoice) {
    notFound();
  }
  const customers = await (await getCustomerService()).list(user.userId);
  return (
    <AppShell appId={app.id}>
      <h1>Edit invoice</h1>
      <InvoiceEditorWithCustomers
        action={updateInvoice.bind(null, id)}
        initial={invoice}
        customers={customers}
        submitLabel="Save draft"
      />
    </AppShell>
  );
}
