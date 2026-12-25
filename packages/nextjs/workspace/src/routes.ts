import { createAuth } from "@invoice-builder/nextjs-auth";
import { createPortalLoginRoute } from "@invoice-builder/nextjs-client-portal";
import { createCsvJobCallbackRoute, createSyncCallbackRoute } from "@invoice-builder/nextjs-customer";
import { createInvoicePdfCallbackRoute, createInvoicePdfRoute } from "@invoice-builder/nextjs-invoice";
import { createScheduledRunRoute } from "@invoice-builder/nextjs-payments";
import { createStatementCallbackRoute, createStatementPdfRoute } from "@invoice-builder/nextjs-statement";
import { createReminderRun, REMINDER_RUN_PATH } from "./reminder-run";
import { createWorkspaceServices } from "./services";

/**
 * Route handlers shared by every app, given the app's id. Each app re-exports one handler
 * per route file, the same way it re-exports pages.
 */
export function createWorkspaceRoutes(appId: string, auth = createAuth()) {
  const services = createWorkspaceServices(appId);
  const { getCsvJobService, getInvoicePdfService, getPortalService, getStatementService, getSyncService } = services;
  return {
    /** Called by a QStash schedule: emails today's payment reminders of every owner in this app. */
    reminderRun: createScheduledRunRoute(appId, REMINDER_RUN_PATH, createReminderRun(services), process.env, "REMINDER_RUN_BASE_URL"),
    /** The OAuth return of a Xero, QuickBooks Online or HubSpot connection. */
    syncCallback: createSyncCallbackRoute(getSyncService, auth),
    /** The worker's answer to a customer CSV import or export, delivered by QStash. */
    customerCsvCallback: createCsvJobCallbackRoute(appId, getCsvJobService),
    /** The worker's answer to an invoice PDF request, delivered by QStash. */
    invoicePdfCallback: createInvoicePdfCallbackRoute(appId, getInvoicePdfService),
    invoicePdf: createInvoicePdfRoute(getInvoicePdfService),
    statementCallback: createStatementCallbackRoute(appId, getStatementService),
    statementPdf: createStatementPdfRoute(getStatementService),
    /** The emailed client-portal link: starts a portal session, never a workspace session. */
    portalLogin: createPortalLoginRoute(getPortalService),
  };
}
