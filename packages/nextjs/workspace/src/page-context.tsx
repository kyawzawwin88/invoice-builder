import type { ReactNode } from "react";
import { SideNav, getApp, type AppId, type NavSection } from "@invoice-builder/nextjs-app-shell";
import { translator, type Catalog, type Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { getLanguage } from "@invoice-builder/nextjs-app-shell/i18n/server";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { createRecordsSections, type RecordActions, type RecordKind } from "@invoice-builder/nextjs-customer-records";
import type { AutopayActions, WorkspaceActions } from "./actions";
import type { RecordSelection } from "./record-selection";
import { createWorkspaceServices } from "./services";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export type IdParams = Promise<{ id: string }>;

export interface WorkspacePagesOptions {
  appId: AppId;
  /** What the app calls the people it bills. */
  term: Term;
  /** The app's own `"use server"` actions: forms must receive server actions, not plain functions. */
  actions: WorkspaceActions;
  signOut: () => Promise<void>;
  /** The app's own `"use server"` autopay actions; an app that passes none shows no autopay section. */
  autopay?: AutopayActions;
  /** The record kinds the app tracks on a customer, with its own `"use server"` actions; none shows no records. */
  records?: RecordActions & { kinds: readonly RecordKind[] };
  /** The customer records its invoices can include; the app passes the same to its actions. */
  recordSelection?: RecordSelection;
  /** Whether drafts capture a settlement currency and rate; the app passes the same to its actions. */
  settlementDetails?: boolean;
  /** App-specific sections shown on the customer page after autopay, such as the app's own billing setup. */
  customerSections?: (customerId: string) => ReactNode;
  /** App-specific pages reached from the invoice list's toolbar, beside New invoice. */
  invoiceListLinks?: readonly { href: string; label: string | Catalog<Readonly<{ label: string }>> }[];
}

/** The messages of a catalog in the request's language, naming the people billed with the app's term. */
function translationsFor(term: Term) {
  const locale = async () => ({ language: await getLanguage(), term });
  return {
    locale,
    translations: async <E extends Readonly<Record<string, string>>>(catalog: Catalog<E>) => translator(catalog, await locale()),
  };
}

/** What every page of one app shares: its session checks, services, actions and side navigation. */
export function createPageContext({ appId, signOut, records, recordSelection, ...options }: WorkspacePagesOptions) {
  // Authenticated pages only: login and register render AppShell without the side navigation.
  const sideNav = (current?: NavSection) => <SideNav current={current} signOut={signOut} />;
  const services = createWorkspaceServices(appId, recordSelection);
  const recordsSection =
    records &&
    createRecordsSections(records.kinds, services.customerRecords(records.kinds, options.term).getRecordService, {
      saveAction: records.saveRecord,
      removeAction: records.removeRecord,
    }, options.term);
  return { ...options, ...services, recordSelection, recordsSection, auth: createAuth(), app: getApp(appId), sideNav, ...translationsFor(options.term) };
}

export type PageContext = ReturnType<typeof createPageContext>;
