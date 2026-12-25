const mocks = vi.hoisted(() => ({
  callback: vi.fn(),
  syncCallback: vi.fn(),
  csvCallback: vi.fn(),
  pdf: vi.fn(),
  portalLogin: vi.fn(),
  invoiceCallback: vi.fn(),
  invoicePdf: vi.fn(),
  requireSession: vi.fn(),
  reminders: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-customer", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createSyncCallbackRoute: mocks.syncCallback.mockImplementation(() => ({ GET: "sync-get" })),
  createCsvJobCallbackRoute: mocks.csvCallback.mockImplementation(() => ({ POST: "csv-post" })),
}));
vi.mock("@invoice-builder/nextjs-invoice", () => ({
  createInvoicePdfCallbackRoute: mocks.invoiceCallback.mockImplementation(() => ({ POST: "invoice-post" })),
  createInvoicePdfRoute: mocks.invoicePdf.mockImplementation(() => ({ GET: "invoice-get" })),
}));
vi.mock("@invoice-builder/nextjs-statement", () => ({
  createStatementCallbackRoute: mocks.callback.mockImplementation(() => ({ POST: "post" })),
  createStatementPdfRoute: mocks.pdf.mockImplementation(() => ({ GET: "get" })),
}));
vi.mock("@invoice-builder/nextjs-client-portal", () => ({
  createPortalLoginRoute: mocks.portalLogin.mockImplementation(() => ({ GET: "portal-get" })),
}));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("./services", () => ({
  createWorkspaceServices: () => ({
    getStatementService: "statement-service-getter",
    getInvoicePdfService: "invoice-pdf-service-getter",
    getSyncService: "sync-service-getter",
    getPortalService: "portal-service-getter",
    getCsvJobService: "csv-job-service-getter",
    getReminderService: mocks.reminders,
  }),
}));

import { createWorkspaceRoutes } from "./routes";

describe("createWorkspaceRoutes", () => {
  it("builds the statement route handlers for the app's id and statement service", () => {
    const routes = createWorkspaceRoutes("freelancers");
    expect(routes).toMatchObject({ statementCallback: { POST: "post" }, statementPdf: { GET: "get" } });
    expect(mocks.callback).toHaveBeenCalledWith("freelancers", "statement-service-getter");
    expect(mocks.pdf).toHaveBeenCalledWith("statement-service-getter");
  });

  it("builds the OAuth return route for the sync service, with the route auth", () => {
    expect(createWorkspaceRoutes("freelancers").syncCallback).toEqual({ GET: "sync-get" });
    expect(mocks.syncCallback).toHaveBeenCalledWith("sync-service-getter", expect.objectContaining({ requireSession: mocks.requireSession }));
  });
});

describe("client portal login route", () => {
  it("is built for the app's portal service and needs no workspace session", () => {
    expect(createWorkspaceRoutes("freelancers").portalLogin).toEqual({ GET: "portal-get" });
    expect(mocks.portalLogin).toHaveBeenCalledWith("portal-service-getter");
  });
});

describe("customer CSV callback route", () => {
  it("is built for the app's id and CSV job service, and needs no workspace session", () => {
    expect(createWorkspaceRoutes("freelancers").customerCsvCallback).toEqual({ POST: "csv-post" });
    expect(mocks.csvCallback).toHaveBeenCalledWith("freelancers", "csv-job-service-getter");
  });
});

describe("invoice PDF routes", () => {
  it("are built for the app's id and invoice PDF service", () => {
    const routes = createWorkspaceRoutes("freelancers");
    expect(routes).toMatchObject({ invoicePdfCallback: { POST: "invoice-post" }, invoicePdf: { GET: "invoice-get" } });
    expect(mocks.invoiceCallback).toHaveBeenCalledWith("freelancers", "invoice-pdf-service-getter");
    expect(mocks.invoicePdf).toHaveBeenCalledWith("invoice-pdf-service-getter");
  });
});

describe("payment reminder run route", () => {
  it("runs nothing without a valid QStash signature", async () => {
    const { reminderRun } = createWorkspaceRoutes("freelancers");
    const call = (headers: Record<string, string>) =>
      reminderRun.POST(new Request("https://app.test/api/webhooks/reminder-run", { method: "POST", body: "{}", headers }));
    vi.stubEnv("REMINDER_RUN_BASE_URL", "https://app.test");
    vi.stubEnv("QSTASH_CURRENT_SIGNING_KEY", "current-key");
    vi.stubEnv("QSTASH_NEXT_SIGNING_KEY", "next-key");
    expect((await call({})).status).toBe(401);
    expect((await call({ "Upstash-Signature": "forged" })).status).toBe(401);
    expect(mocks.reminders).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
