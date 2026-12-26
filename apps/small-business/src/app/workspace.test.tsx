import * as appActions from "./actions";
import Route0 from "./dashboard/page";
import Route1 from "./customers/page";
import Route2 from "./customers/new/page";
import Route7 from "./customers/import/page";
import Route8 from "./customers/sync/page";
import { GET as syncCallbackGet } from "./customers/sync/callback/[provider]/route";
import Route3 from "./customers/[id]/page";
import Route4 from "./customers/[id]/edit/page";
import Route5 from "./invoices/new/page";
import Route9 from "./invoices/page";
import Route6 from "./invoices/[id]/edit/page";
import RouteInvoiceDetail from "./invoices/[id]/page";
import { POST as statementCallbackPost } from "./api/webhooks/statements/route";
import { GET as statementPdfGet } from "./customers/[id]/statement/pdf/route";
import { POST as invoicePdfCallbackPost } from "./api/webhooks/invoice-pdf/route";
import { GET as invoicePdfGet } from "./invoices/[id]/pdf/route";
import RoutePortal from "./portal/page";
import RoutePortalInvalid from "./portal/login/invalid/page";
import { GET as portalLoginGet } from "./portal/login/[token]/route";
import { POST as customerCsvCallbackPost } from "./api/webhooks/customer-csv/route";

import RouteReviewQueue from "./payment-records/page";
import RoutePaymentImport from "./payment-records/import/page";
import { POST as paymentCsvCallbackPost } from "./api/webhooks/payment-csv/route";

const mocks = vi.hoisted(() => ({
  createPaymentRecordActions: vi.fn(),
  createPaymentRecordPages: vi.fn(),
  createPaymentRecordCallbackRoute: vi.fn(),
  createWorkspaceActions: vi.fn(),
  createWorkspacePages: vi.fn(),
  createWorkspaceRoutes: vi.fn(),
  actions: {} as Record<string, ReturnType<typeof vi.fn>>,
  pages: {} as Record<string, string>,
}));

vi.mock("@invoice-builder/nextjs-workspace", () => {
  for (const name of ['createCustomer', 'importCustomers', 'csvJobStatus', 'startCustomerExport', 'connectProvider', 'disconnectProvider', 'saveSyncMapping', 'syncProvider', 'addCustomerInline', 'updateCustomer', 'archiveCustomer', 'unarchiveCustomer', 'deleteCustomer', 'createInvoice', 'updateInvoice', 'issueInvoice', 'deleteInvoice', 'recordPayment', 'reversePayment', 'voidInvoice', 'requestInvoicePdf', 'saveContact', 'removeContact', 'saveNote', 'removeNote', 'addTag', 'removeTag', 'sendInvoiceEmail', 'retryInvoiceEmail', 'generateStatement', 'retryStatement', 'sendStatement', 'sendPortalLink', 'revokePortalLink', 'payPortalInvoice', 'signOutOfPortal']) {
    mocks.actions[name] = vi.fn(async (...args: unknown[]) => `${name}:${args.join(",")}`);
  }
  for (const name of ['PortalPage', 'PortalLinkInvalidPage', 'DashboardPage', 'CustomersPage', 'ImportCustomersPage', 'SyncCustomersPage', 'NewCustomerPage', 'CustomerDetailPage', 'EditCustomerPage', 'NewInvoicePage', 'EditInvoicePage', 'InvoicesPage', 'InvoiceDetailPage']) {
    mocks.pages[name] = `page:${name}`;
  }
  mocks.createWorkspaceActions.mockReturnValue(mocks.actions);
  mocks.createWorkspacePages.mockReturnValue(mocks.pages);
  mocks.createWorkspaceRoutes.mockReturnValue({
    statementCallback: { POST: "post:statement-callback" },
    invoicePdfCallback: { POST: "post:invoice-pdf-callback" },
    invoicePdf: { GET: "get:invoice-pdf" },
    statementPdf: { GET: "get:statement-pdf" },
    customerCsvCallback: { POST: "post:customer-csv-callback" },
    syncCallback: { GET: "get:sync-callback" },
    portalLogin: { GET: "get:portal-login" },
  });
  return {
    createWorkspaceActions: mocks.createWorkspaceActions,
    createWorkspacePages: mocks.createWorkspacePages,
    createWorkspaceRoutes: mocks.createWorkspaceRoutes,
  };
});
vi.mock("@invoice-builder/nextjs-payment-records", () => {
  mocks.createPaymentRecordActions.mockReturnValue({
    importPaymentRecords: vi.fn(async (...args: unknown[]) => `import:${args.join(",")}`),
    paymentImportStatus: vi.fn(async (...args: unknown[]) => `status:${args.join(",")}`),
  });
  mocks.createPaymentRecordPages.mockReturnValue({ ReviewQueuePage: "page:ReviewQueue", ImportPage: "page:Import" });
  mocks.createPaymentRecordCallbackRoute.mockReturnValue({ POST: "post:payment-csv-callback" });
  return {
    createPaymentRecordActions: mocks.createPaymentRecordActions,
    createPaymentRecordPages: mocks.createPaymentRecordPages,
    createPaymentRecordCallbackRoute: mocks.createPaymentRecordCallbackRoute,
  };
});
vi.mock("../domains/identity/actions", () => ({ signOut: "sign-out" }));

import { app } from "../domains/manual-invoicing/entry";
import { term } from "./term";

const actionsCall = mocks.createWorkspaceActions.mock.calls[0];
const pagesCall = mocks.createWorkspacePages.mock.calls[0];
const routesCall = mocks.createWorkspaceRoutes.mock.calls[0];
const paymentCalls = [mocks.createPaymentRecordActions, mocks.createPaymentRecordPages, mocks.createPaymentRecordCallbackRoute]
  .map((factory) => factory.mock.calls[0]);

describe("small-business workspace wiring", () => {
  it("builds the shared workspace pages and actions for this app's id", () => {
    expect(actionsCall).toEqual([app.id, { term }]);
    expect(pagesCall).toEqual([{
      appId: app.id, term,
      actions: appActions,
      signOut: "sign-out",
      invoiceListLinks: [{ href: "/payment-records", label: expect.objectContaining({ en: { label: "Review queue" } }) }],
    }]);
  });

  it("serves each route with the matching shared page", () => {
    const routes = [Route0, Route1, Route2, Route3, Route4, Route5, Route6, Route7, Route8, Route9];
    expect(routes).toEqual(['page:DashboardPage', 'page:CustomersPage', 'page:NewCustomerPage', 'page:CustomerDetailPage', 'page:EditCustomerPage', 'page:NewInvoicePage', 'page:EditInvoicePage', 'page:ImportCustomersPage', 'page:SyncCustomersPage', 'page:InvoicesPage']);
    expect(RouteInvoiceDetail).toBe("page:InvoiceDetailPage");
  });

  it("serves the client portal pages", () => {
    expect(RoutePortal).toBe("page:PortalPage");
    expect(RoutePortalInvalid).toBe("page:PortalLinkInvalidPage");
  });

  it("delegates every server action to the shared workspace actions", async () => {
    for (const name of ['createCustomer', 'importCustomers', 'csvJobStatus', 'startCustomerExport', 'connectProvider', 'disconnectProvider', 'saveSyncMapping', 'syncProvider', 'addCustomerInline', 'updateCustomer', 'archiveCustomer', 'unarchiveCustomer', 'deleteCustomer', 'createInvoice', 'updateInvoice', 'issueInvoice', 'deleteInvoice', 'recordPayment', 'reversePayment', 'voidInvoice', 'requestInvoicePdf', 'saveContact', 'removeContact', 'saveNote', 'removeNote', 'addTag', 'removeTag', 'sendInvoiceEmail', 'retryInvoiceEmail', 'generateStatement', 'retryStatement', 'sendStatement', 'sendPortalLink', 'revokePortalLink', 'payPortalInvoice', 'signOutOfPortal'] as const) {
      await expect((appActions[name] as (...args: unknown[]) => Promise<string>)("a", "b")).resolves.toBe(`${name}:a,b`);
    }
  });

  it("composes payment record import for this app", async () => {
    expect(paymentCalls).toEqual([[app.id], [{ appId: app.id, actions: appActions, signOut: "sign-out" }], [app.id]]);
    expect([RouteReviewQueue, RoutePaymentImport, paymentCsvCallbackPost]).toEqual(["page:ReviewQueue", "page:Import", "post:payment-csv-callback"]);
    await expect((appActions.importPaymentRecords as unknown as (...args: unknown[]) => Promise<string>)("a", "b")).resolves.toBe("import:a,b");
    await expect(appActions.paymentImportStatus("j1")).resolves.toBe("status:j1");
  });

  it("builds the shared route handlers for this app's id and serves them from the route files", () => {
    expect(routesCall).toEqual([app.id]);
    expect(statementCallbackPost).toBe("post:statement-callback");
    expect(statementPdfGet).toBe("get:statement-pdf");
    expect(invoicePdfCallbackPost).toBe("post:invoice-pdf-callback");
    expect(invoicePdfGet).toBe("get:invoice-pdf");
    expect(customerCsvCallbackPost).toBe("post:customer-csv-callback");
    expect(syncCallbackGet).toBe("get:sync-callback");
    expect(portalLoginGet).toBe("get:portal-login");
  });
});
