import { AppShell } from "@invoice-builder/nextjs-app-shell";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import {
  CustomerForm,
  EMPTY_VALUES as EMPTY_CUSTOMER,
  ImportForm,
  SyncPanel,
} from "@invoice-builder/nextjs-customer/views";
import { PAGE_MESSAGES } from "./messages/pages";
import type { PageContext, SearchParams } from "./page-context";

/** The pages that bring customers in: import, sync and create. */
export function createCustomerIntakePages({ app, auth, sideNav, actions, getSyncService, translations, locale }: PageContext) {
  async function ImportCustomersPage() {
    await auth.requireSession();
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>{t("importCustomers")}</h1>
        <ImportForm action={actions.importCustomers} status={actions.csvJobStatus} />
      </AppShell>
    );
  }

  async function SyncCustomersPage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { provider, notice, problem } = await searchParams;
    const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>{t("syncCustomers")}</h1>
        <SyncPanel
          locale={await locale()}
          providers={await (await getSyncService()).overview(user.userId)}
          actions={{
            connect: actions.connectProvider,
            disconnect: actions.disconnectProvider,
            saveMapping: actions.saveSyncMapping,
            sync: actions.syncProvider,
          }}
          provider={text(provider)}
          notice={text(notice)}
          problem={text(problem)}
        />
      </AppShell>
    );
  }

  async function NewCustomerPage() {
    await auth.requireSession();
    const t = await translations(PAGE_MESSAGES);
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav("customers")}>
        <h1>{t("newCustomer")}</h1>
        <CustomerForm
          action={actions.createCustomer}
          initial={EMPTY_CUSTOMER}
          submitLabel={t("createCustomer")}
        />
      </AppShell>
    );
  }

  return { ImportCustomersPage, SyncCustomersPage, NewCustomerPage };
}
