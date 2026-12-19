import { AppShell, type AppId } from "@invoice-builder/nextjs-app-shell";
import { register, signIn } from "./actions";
import { LoginForm, RegisterForm } from "./forms";

export interface AuthPageProps {
  appId: AppId;
}

/** Shared sign-in page: every app's `/login` route renders this with its own identity. */
export function LoginPage({ appId }: Readonly<AuthPageProps>) {
  return (
    <AppShell appId={appId}>
      <LoginForm action={signIn} />
    </AppShell>
  );
}

/** Shared registration page: every app's `/register` route renders this with its own identity. */
export function RegisterPage({ appId }: Readonly<AuthPageProps>) {
  return (
    <AppShell appId={appId}>
      <RegisterForm action={register} />
    </AppShell>
  );
}
