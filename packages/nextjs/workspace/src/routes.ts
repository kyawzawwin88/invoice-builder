import { createAuth } from "@invoice-builder/nextjs-auth";
import { createPortalLoginRoute } from "@invoice-builder/nextjs-client-portal";
import {
  buildCustomerList,
  customersCsv,
  exportFilename,
  parseListQuery,
} from "@invoice-builder/nextjs-customer";
import { createSyncCallbackRoute } from "@invoice-builder/nextjs-customer";
import { createStatementCallbackRoute, createStatementPdfRoute } from "@invoice-builder/nextjs-statement";
import { createWorkspaceServices } from "./services";

/**
 * Route handlers shared by every app, given the app's id. Each app re-exports one handler
 * per route file, the same way it re-exports pages.
 */
export function createWorkspaceRoutes(appId: string, auth = createAuth(), now = () => new Date()) {
  const { getCustomerService, getInvoiceService, getPortalService, getStatementService, getSyncService } = createWorkspaceServices(appId);
  return {
    /** The OAuth return of a Xero, QuickBooks Online or HubSpot connection. */
    syncCallback: createSyncCallbackRoute(getSyncService, auth),
    statementCallback: createStatementCallbackRoute(appId, getStatementService),
    statementPdf: createStatementPdfRoute(getStatementService),
    /** The emailed client-portal link: starts a portal session, never a workspace session. */
    portalLogin: createPortalLoginRoute(getPortalService),
    /** The customer list as CSV: the user's own customers, with the list's search, filters and sort. */
    customersCsv: {
      async GET(request: Request): Promise<Response> {
        const user = await auth.requireSession();
        const query = parseListQuery(Object.fromEntries(new URL(request.url).searchParams));
        const [customers, lastInvoices] = await Promise.all([
          getCustomerService().then((service) => service.listSummaries(user.userId)),
          getInvoiceService().then((service) => service.lastInvoiceDates(user.userId)),
        ]);
        return new Response(customersCsv(buildCustomerList(customers, lastInvoices, query)), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${exportFilename(now())}"`,
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  };
}
