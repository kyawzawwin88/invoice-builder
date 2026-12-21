import { AppSelection, AppShell, CenteredShell, type AppId } from "@invoice-builder/nextjs-app-shell";
import { register, selectApp, signIn } from "./actions";
import { createAuth } from "./next-auth";
import { LoginForm, RegisterForm } from "./forms";

export interface AuthPageProps {
  appId: AppId;
}

// Sign-in and registration are app-independent; `appId` stays in the props so every app route keeps its call shape.
/** Shared sign-in page: only the login panel, centered, with no navigation. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function LoginPage(_props: Readonly<AuthPageProps>) {
  return (
    <CenteredShell>
      <LoginForm action={signIn} />
    </CenteredShell>
  );
}

/** Shared registration page: only the registration panel, centered like sign-in. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function RegisterPage(_props: Readonly<AuthPageProps>) {
  return (
    <CenteredShell>
      <RegisterForm action={register} />
    </CenteredShell>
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
