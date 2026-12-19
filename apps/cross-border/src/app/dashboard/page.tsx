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
      <form action={signOut}>
        <button type="submit">Sign out</button>
      </form>
    </AppShell>
  );
}
