import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { auth } from "../../../domains/identity/auth";
import { createCustomer } from "../../../domains/customer/actions";
import { CustomerForm } from "../../../domains/customer/form";
import { EMPTY_VALUES } from "../../../domains/customer/validation";
import { app } from "../../../domains/multi-currency-billing/entry";

export default async function Page() {
  await auth.requireSession();
  return (
    <AppShell appId={app.id}>
      <h1>New customer</h1>
      <CustomerForm action={createCustomer} initial={EMPTY_VALUES} submitLabel="Create customer" />
    </AppShell>
  );
}
