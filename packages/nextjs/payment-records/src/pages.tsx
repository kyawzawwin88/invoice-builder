import { AppShell, SideNav, getApp, type AppId } from "@invoice-builder/nextjs-app-shell";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { selectApp } from "@invoice-builder/nextjs-auth/actions";
import type { PaymentRecordActions } from "./actions";
import { ImportForm } from "./import-form";
import { MAX_SEARCH_LENGTH, ReviewQueue } from "./queue-view";
import { createPaymentRecordRuntime } from "./runtime";

export interface PaymentRecordPagesOptions {
  appId: AppId;
  /** The app's own `"use server"` actions: forms must receive server actions. */
  actions: PaymentRecordActions;
  signOut: () => Promise<void>;
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The review queue and import pages of one app; an app re-exports each as its route. */
export function createPaymentRecordPages({ appId, actions, signOut }: PaymentRecordPagesOptions) {
  const auth = createAuth();
  const runtime = createPaymentRecordRuntime(appId);
  const app = getApp(appId);
  const sideNav = <SideNav current="invoices" signOut={signOut} />;

  async function ReviewQueuePage({ searchParams }: Readonly<{ searchParams: SearchParams }>) {
    const user = await auth.requireSession();
    const { q } = await searchParams;
    const records = await (await runtime.getService()).list(user.userId);
    const rows = records.map(({ _id, date, amount, currency, reference, payer }) =>
      ({ id: _id.toHexString(), date, amount, currency, reference, payer }));
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav}>
        <ReviewQueue rows={rows} q={typeof q === "string" ? q.trim().slice(0, MAX_SEARCH_LENGTH) : ""} />
      </AppShell>
    );
  }

  async function ImportPage() {
    await auth.requireSession();
    return (
      <AppShell appId={app.id} selectApp={selectApp} sideNav={sideNav}>
        <h1>Import payment records</h1>
        <ImportForm action={actions.importPaymentRecords} status={actions.paymentImportStatus} />
      </AppShell>
    );
  }

  return { ReviewQueuePage, ImportPage };
}
