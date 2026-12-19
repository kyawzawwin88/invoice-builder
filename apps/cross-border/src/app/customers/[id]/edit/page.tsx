import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { notFound } from "next/navigation";
import { updateCustomer } from "../../../../domains/customer/actions";
import { CustomerForm } from "../../../../domains/customer/form";
import { getCustomerService } from "../../../../domains/customer/runtime";
import { auth } from "../../../../domains/identity/auth";
import { app } from "../../../../domains/multi-currency-billing/entry";

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const user = await auth.requireSession();
  const { id } = await params;
  const customer = await (await getCustomerService()).get(user.userId, id);
  if (!customer) {
    notFound();
  }
  return (
    <AppShell appId={app.id}>
      <h1>Edit customer</h1>
      <CustomerForm
        action={updateCustomer.bind(null, id)}
        initial={customer}
        submitLabel="Save customer"
      />
    </AppShell>
  );
}
