import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { getCustomerService } from "../../../domains/customer/runtime";
import { auth } from "../../../domains/identity/auth";
import { createInvoice } from "../../../domains/invoice/actions";
import { EMPTY_VALUES } from "../../../domains/invoice/validation";
import { app } from "../../../domains/multi-currency-billing/entry";
import { InvoiceEditorWithCustomers } from "../invoice-editor";

export default async function Page() {
  const user = await auth.requireSession();
  const customers = await (await getCustomerService()).list(user.userId);
  return (
    <AppShell appId={app.id}>
      <h1>New invoice</h1>
      <InvoiceEditorWithCustomers
        action={createInvoice}
        initial={EMPTY_VALUES}
        customers={customers}
        submitLabel="Create draft"
      />
    </AppShell>
  );
}
