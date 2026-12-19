import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { RegisterForm } from "@invoice-builder/nextjs-auth/forms";
import { register } from "../../domains/identity/actions";
import { app } from "../../domains/multi-currency-billing/entry";

export default function Page() {
  return (
    <AppShell appId={app.id}>
      <RegisterForm action={register} />
    </AppShell>
  );
}
