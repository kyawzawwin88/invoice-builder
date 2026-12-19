import Link from "next/link";
import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { signOut } from "../../domains/identity/actions";
import { auth } from "../../domains/identity/auth";
import { app } from "../../domains/multi-currency-billing/entry";

export default async function Page() {
  const user = await auth.requireSession();
  return (
    <AppShell appId={app.id}>
      <h1>{app.name} dashboard</h1>
      <p>Signed in as {user.email}</p>
      <p>
        <Link href="/customers">Customers</Link>
      </p>
      <p>
        <Link href="/customers/new">New customer</Link>
      </p>
      <p>
        <Link href="/invoices/new">New invoice</Link>
      </p>
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </AppShell>
  );
}
