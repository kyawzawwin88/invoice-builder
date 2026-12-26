import type { Term } from "@invoice-builder/nextjs-app-shell/i18n";
import { createAuth } from "@invoice-builder/nextjs-auth";
import { createPortalActions } from "@invoice-builder/nextjs-client-portal";
import {
  buildCustomerList,
  createCustomerActions,
  createSyncActions,
  exportCustomers,
  parseListQuery,
  type StartResult,
} from "@invoice-builder/nextjs-customer";
import type { RecordActions, RecordKind } from "@invoice-builder/nextjs-customer-records";
import { createInvoiceActions, createInvoicePdfActions } from "@invoice-builder/nextjs-invoice";
import { createPaymentsActions } from "@invoice-builder/nextjs-payments";
import { createStatementActions } from "@invoice-builder/nextjs-statement";
import { headers } from "next/headers";
import { createDeleteCustomer, createRetryInvoiceEmail, createSendInvoiceEmail, type SendInvoiceEmailState } from "./customer-invoice-actions";
import { outstandingByCustomer } from "./outstanding";
import type { RecordSelection } from "./record-selection";
import { createWorkspaceServices } from "./services";

export type { SendInvoiceEmailState };

type WorkspaceServices = ReturnType<typeof createWorkspaceServices>;

/**
 * Starts a background export of the customers a list URL query shows: the user's own customers,
 * with the list's search, filters and sort. Customers and invoices are separate domains, so the
 * last invoice dates come from the invoice service.
 */
function createCustomerExport(auth: ReturnType<typeof createAuth>, services: WorkspaceServices) {
  return async function startCustomerExport(search: string): Promise<StartResult> {
    const user = await auth.requireSession();
    const query = parseListQuery(Object.fromEntries(new URLSearchParams(search)));
    const [customers, lastInvoices, latePayers, openRows] = await Promise.all([
      services.getCustomerService().then((service) => service.listSummaries(user.userId)),
      services.getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
      services.getInvoiceService().then((service) => service.latePayerIds(user.userId)),
      services.getInvoiceService().then((service) => service.openRowsByCustomer(user.userId)),
    ]);
    const outstanding = outstandingByCustomer(customers, openRows);
    const list = buildCustomerList(customers, lastInvoices, query, latePayers, outstanding);
    return (await services.getCsvJobService()).startExport(user.userId, exportCustomers(list));
  };
}

export interface WorkspaceActionsOptions {
  /** What the app calls the people it bills. */
  term: Term;
  /** The customer records its invoices can include; the app passes the same to its pages. */
  selection?: RecordSelection;
  /** Whether drafts capture a settlement currency and rate; the app passes the same to its pages. */
  settlementDetails?: boolean;
}

/**
 * Every customer and invoice action of one app. Plain functions, not server actions: the app
 * re-exports them from its own `"use server"` module.
 */
export function createWorkspaceActions(appId: string, { term, selection, settlementDetails }: WorkspaceActionsOptions) {
  const auth = createAuth();
  const services = createWorkspaceServices(appId, selection);
  const { getCsvJobService, getCustomerService, getInvoicePdfService, getInvoiceService, getPortalService, getStatementService, getSyncService } = services;

  return {
    ...createCustomerActions(getCustomerService, getCsvJobService, term),
    startCustomerExport: createCustomerExport(auth, services),
    ...createSyncActions(getSyncService, headers, auth),
    ...createStatementActions(getStatementService, auth),
    ...createInvoiceActions(getInvoiceService, settlementDetails ?? false, term),
    ...createInvoicePdfActions(getInvoicePdfService, auth, term),
    ...createPortalActions(getPortalService, auth, term),
    deleteCustomer: createDeleteCustomer(auth, services),
    sendInvoiceEmail: createSendInvoiceEmail(auth, services, term),
    retryInvoiceEmail: createRetryInvoiceEmail(auth, services, term),
  };
}

export type WorkspaceActions = ReturnType<typeof createWorkspaceActions>;

/**
 * Saved-card and autopay actions of one app. Kept apart from `createWorkspaceActions`: an app
 * opts in by re-exporting these from its own `"use server"` module and passing them to the pages.
 */
export function createAutopayActions(appId: string, term: Term) {
  return createPaymentsActions(createWorkspaceServices(appId).getPaymentsService, term);
}

export type AutopayActions = ReturnType<typeof createAutopayActions>;

/**
 * Save and remove actions for the record kinds one app tracks on a customer. Like autopay, an app
 * opts in by re-exporting these from its own `"use server"` module and passing them to the pages.
 */
export function createCustomerRecordActions(appId: string, kinds: readonly RecordKind[], term: Term): RecordActions {
  return createWorkspaceServices(appId).customerRecords(kinds, term).actions;
}
