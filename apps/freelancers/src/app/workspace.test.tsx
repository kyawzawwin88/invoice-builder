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

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  addSchedule: vi.fn(),
  listSchedules: vi.fn(),
  updateSchedule: vi.fn(),
  removeSchedule: vi.fn(),
  setSchedulePaused: vi.fn(),
  getSchedule: vi.fn(),
  listCustomers: vi.fn(),
  refresh: vi.fn(),
  createWorkspaceActions: vi.fn(),
  createAutopayActions: vi.fn(),
  createWorkspacePages: vi.fn(),
  createWorkspaceRoutes: vi.fn(),
  actions: {} as Record<string, ReturnType<typeof vi.fn>>,
  autopay: {} as Record<string, ReturnType<typeof vi.fn>>,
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
  for (const name of ['beginSetup', 'enableAutopay', 'resumeAutopay', 'disableAutopay']) {
    mocks.autopay[name] = vi.fn(async (...args: unknown[]) => `${name}:${args.join(",")}`);
  }
  mocks.createAutopayActions.mockReturnValue(mocks.autopay);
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
    createWorkspaceServices: () => ({ getCustomerService: async () => ({ list: mocks.listCustomers }) }),
    createWorkspaceActions: mocks.createWorkspaceActions,
    createAutopayActions: mocks.createAutopayActions,
    createWorkspacePages: mocks.createWorkspacePages,
    createWorkspaceRoutes: mocks.createWorkspaceRoutes,
  };
});
vi.mock("../domains/identity/actions", () => ({ signOut: "sign-out" }));
vi.mock("@invoice-builder/nextjs-auth", () => ({ createAuth: () => ({ requireSession: mocks.requireSession }) }));
vi.mock("@invoice-builder/nextjs-app-shell/i18n/server", () => ({ getLanguage: async () => "en" }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => import("@invoice-builder/nextjs-app-shell/vitest-navigation"));
vi.mock("../domains/recurring-invoicing/runtime", () => ({
  createRecurringService: () => ({
    addSchedule: mocks.addSchedule,
    listSchedules: mocks.listSchedules,
    updateSchedule: mocks.updateSchedule,
    removeSchedule: mocks.removeSchedule,
    setSchedulePaused: mocks.setSchedulePaused,
    getSchedule: mocks.getSchedule,
  }),
  GONE: "gone",
}));

import { app } from "../domains/recurring-invoicing/entry";
import { templateForm } from "../domains/recurring-invoicing/template-test-support";
import { render, screen } from "@testing-library/react";
import { RecurringInvoiceSection } from "./recurring-section";
import { term } from "./term";

const actionsCall = mocks.createWorkspaceActions.mock.calls[0];
const pagesCall = mocks.createWorkspacePages.mock.calls[0];
const routesCall = mocks.createWorkspaceRoutes.mock.calls[0];
const autopayCall = mocks.createAutopayActions.mock.calls[0];

describe("freelancers workspace wiring", () => {
  it("builds the shared workspace pages and actions for this app's id", () => {
    expect(actionsCall).toEqual([app.id, { term }]);
    expect(pagesCall).toEqual([{
      appId: app.id, term,
      actions: appActions,
      signOut: "sign-out",
      autopay: { beginSetup: appActions.beginAutopaySetup, enableAutopay: appActions.enableAutopay, resumeAutopay: appActions.resumeAutopay, disableAutopay: appActions.disableAutopay },
      customerSections: expect.any(Function),
    }]);
    expect(autopayCall).toEqual([app.id, term]);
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
    for (const name of ['createCustomer', 'importCustomers', 'csvJobStatus', 'startCustomerExport', 'connectProvider', 'disconnectProvider', 'saveSyncMapping', 'syncProvider', 'addCustomerInline', 'updateCustomer', 'archiveCustomer', 'unarchiveCustomer', 'deleteCustomer', 'createInvoice', 'updateInvoice', 'issueInvoice', 'deleteInvoice', 'recordPayment', 'reversePayment', 'voidInvoice', 'requestInvoicePdf', 'saveContact', 'removeContact', 'saveNote', 'removeNote', 'addTag', 'removeTag', 'sendInvoiceEmail', 'retryInvoiceEmail', 'generateStatement', 'retryStatement', 'sendStatement', 'enableAutopay', 'resumeAutopay', 'disableAutopay', 'sendPortalLink', 'revokePortalLink', 'payPortalInvoice', 'signOutOfPortal'] as const) {
      await expect((appActions[name] as (...args: unknown[]) => Promise<string>)("a", "b")).resolves.toBe(`${name}:a,b`);
    }
    await expect((appActions.beginAutopaySetup as (...args: unknown[]) => Promise<string>)("a")).resolves.toBe("beginSetup:a");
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

describe("freelancers recurring invoice section", () => {
  it("shows the customer's saved recurring invoices on the customer page, for the signed-in user", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.listCustomers.mockResolvedValue([
      { id: "c1", currency: "EUR", paymentTerms: "14", taxRate: "", language: "", reminderSchedule: "", billingAddress: "2 Side Rd" },
    ]);
    mocks.listSchedules.mockResolvedValue([
      { id: "s1", amountMinor: 4250, currency: "USD", intervalMonths: 1, nextDueAt: new Date("2026-03-15T00:00:00Z") },
      { id: "s2", amountMinor: 9900, currency: "EUR", intervalMonths: 3, nextDueAt: new Date("2026-04-01T00:00:00Z") },
      { id: "s3", amountMinor: 100, currency: "USD", intervalMonths: 1, nextDueAt: new Date("2026-02-01T00:00:00Z") },
    ]);
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-01T00:00:00Z") });
    const { customerSections } = pagesCall[0] as { customerSections: (id: string) => { type: unknown; props: { customerId: string } } };
    const element = customerSections("c1");
    expect(element.type).toBe(RecurringInvoiceSection);
    render(await RecurringInvoiceSection(element.props));
    vi.useRealTimers();
    expect(mocks.listSchedules).toHaveBeenCalledWith("u1", "c1");
    expect(mocks.listCustomers).toHaveBeenCalledWith("u1", "c1");
    expect((screen.getByLabelText("Billing address") as HTMLTextAreaElement).value).toBe("2 Side Rd");
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Recurring invoice ActiveUSD 42.50 · Every month · Next run Mar 15, 2026",
      "Recurring invoice ActiveEUR 99.00 · Every 3 months · Next run Apr 1, 2026",
      "Recurring invoice ActiveUSD 1.00 · Every month · Due now",
    ]);
  });

  it("starts a new series empty when the signed-in user has no such customer", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.listSchedules.mockResolvedValue([]);
    mocks.listCustomers.mockResolvedValue([]);
    render(await RecurringInvoiceSection({ customerId: "c9" }));
    expect((screen.getByLabelText("Billing address") as HTMLTextAreaElement).value).toBe("");
  });
});

describe("freelancers recurring invoice actions", () => {
  it("sets up a recurring invoice for the signed-in user, or says what is wrong", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.refresh.mockClear();
    const CUSTOMER = "c".repeat(24);

    mocks.addSchedule.mockResolvedValueOnce({ ok: true, id: "s1" });
    expect(await appActions.saveRecurringInvoice(CUSTOMER, undefined, templateForm())).toMatchObject({ saved: true });
    expect(mocks.addSchedule).toHaveBeenCalledWith("u1", expect.objectContaining({ customerId: CUSTOMER, amountMinor: 8614 }));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);

    mocks.addSchedule.mockResolvedValueOnce({ ok: false, error: "Choose one of your customers" });
    expect(await appActions.saveRecurringInvoice("9".repeat(24), undefined, templateForm())).toMatchObject({
      error: "Choose one of your customers",
    });

    mocks.addSchedule.mockClear();
    expect(await appActions.saveRecurringInvoice(CUSTOMER, undefined, templateForm({ taxRate: "abc" }))).toMatchObject({
      errors: { taxRate: expect.any(String) },
    });
    expect(mocks.addSchedule).not.toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("edits or removes a recurring invoice of the signed-in user and refreshes the page", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.updateSchedule.mockResolvedValue({ ok: true, id: "s1" });
    mocks.getSchedule.mockResolvedValue({ id: "s1" });
    mocks.refresh.mockClear();
    const data = new FormData();
    const fields = { scheduleId: "s1", name: "Hosting", amount: "42", currency: "USD", intervalMonths: "1", nextDue: "2026-03-15" };
    Object.entries(fields).forEach(([name, value]) => data.set(name, value));
    expect(await appActions.saveRecurringInvoice("c1", undefined, data)).toMatchObject({ saved: true });
    expect(mocks.updateSchedule).toHaveBeenCalledWith("u1", "s1", expect.objectContaining({ customerId: "c1", amountMinor: 4200 }));
    await appActions.removeRecurringInvoice("c1", "s1");
    expect(mocks.removeSchedule).toHaveBeenCalledWith("u1", "c1", "s1");
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it("pauses or resumes a recurring invoice of the signed-in user, and refreshes also when it is gone", async () => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.refresh.mockClear();
    mocks.setSchedulePaused.mockResolvedValueOnce({ ok: true, id: "s1" });
    expect(await appActions.setRecurringInvoicePaused("c1", "s1", true)).toEqual({});
    expect(mocks.setSchedulePaused).toHaveBeenLastCalledWith("u1", "c1", "s1", true);
    mocks.setSchedulePaused.mockResolvedValueOnce({ ok: false, error: "gone" });
    expect(await appActions.setRecurringInvoicePaused("c1", "s1", "yes" as unknown as boolean)).toEqual({ error: "gone" });
    expect(mocks.setSchedulePaused).toHaveBeenLastCalledWith("u1", "c1", "s1", false);
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });
});
