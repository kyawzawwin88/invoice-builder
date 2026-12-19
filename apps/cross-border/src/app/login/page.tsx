import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { LoginForm } from "@invoice-builder/nextjs-auth/forms";
import { signIn } from "../../domains/identity/actions";
import { app } from "../../domains/multi-currency-billing/entry";

export default function Page() {
  return (
    <AppShell appId={app.id}>
      <LoginForm action={signIn} />
    </AppShell>
  );
}
