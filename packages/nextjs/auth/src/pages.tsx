import { AppSelection, AppShell, type AppId } from "@invoice-builder/nextjs-app-shell";
import { register, selectApp, signIn } from "./actions";
import { createAuth } from "./next-auth";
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

/** Shared app selection page: every app's `/select-app` route renders this with its own identity. */
export async function SelectAppPage({ appId }: Readonly<AuthPageProps>) {
  await createAuth().requireSession();
  return (
    <AppShell appId={appId} hideAppNav>
      <AppSelection action={selectApp} />
    </AppShell>
  );
}
