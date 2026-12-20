const mocks = vi.hoisted(() => ({
  callback: vi.fn(),
  syncCallback: vi.fn(),
  pdf: vi.fn(),
  portalLogin: vi.fn(),
  requireSession: vi.fn(),
  listSummaries: vi.fn(),
  lastInvoiceDates: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-customer", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createSyncCallbackRoute: mocks.syncCallback.mockImplementation(() => ({ GET: "sync-get" })),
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
    getSyncService: "sync-service-getter",
    getPortalService: "portal-service-getter",
    getCustomerService: async () => ({ listSummaries: mocks.listSummaries }),
    getInvoiceService: async () => ({ lastInvoiceDates: mocks.lastInvoiceDates }),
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

describe("customers CSV route", () => {
  const customers = [
    { id: "1", name: "Bravo", billingEmail: "b@x.test", currency: "USD", tags: ["vip"], archived: false },
    { id: "2", name: "Alpha", billingEmail: "a@x.test", currency: "SGD", tags: [], archived: false },
    { id: "3", name: "Old", billingEmail: "o@x.test", currency: "EUR", tags: ["vip"], archived: true },
    { id: "4", name: "=EVIL()", billingEmail: "e@x.test", currency: "GBP", tags: [], archived: false },
  ];
  const get = (search = "") =>
    createWorkspaceRoutes("freelancers", undefined, () => new Date("2026-12-20T10:00:00Z")).customersCsv.GET(
      new Request(`https://app.test/customers/export${search}`),
    );

  beforeEach(() => {
    mocks.requireSession.mockResolvedValue({ userId: "u1" });
    mocks.listSummaries.mockResolvedValue(customers);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
  });

  it("returns the signed-in user's customers as a dated UTF-8 CSV download", async () => {
    const response = await get();
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    expect(mocks.lastInvoiceDates).toHaveBeenCalledWith("u1");
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="customers-2026-12-20.csv"');
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const lines = (await response.text()).trim().split("\r\n");
    expect(lines.slice(1).map((line) => line.split(",")[0])).toEqual(["'=EVIL()", "Alpha", "Bravo"]);
  });

  it("applies the list's search, tag filter, archived state and sort", async () => {
    const lines = async (search: string) =>
      (await (await get(search)).text()).trim().split("\r\n").slice(1).map((line) => line.split(",")[0]);
    expect(await lines("?tag=VIP")).toEqual(["Bravo"]);
    expect(await lines("?tag=vip&archived=1")).toEqual(["Bravo", "Old"]);
    expect(await lines("?q=alp")).toEqual(["Alpha"]);
    expect(await lines("?sort=name&dir=desc")).toEqual(["Bravo", "Alpha", "'=EVIL()"]);
  });

  it("requires a session before reading anything", async () => {
    mocks.requireSession.mockRejectedValue(new Error("redirect"));
    await expect(get()).rejects.toThrow("redirect");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
  });

  it("dates the file from the real clock by default", async () => {
    const response = await createWorkspaceRoutes("freelancers").customersCsv.GET(new Request("https://app.test/x"));
    expect(response.headers.get("Content-Disposition")).toMatch(/filename="customers-\d{4}-\d{2}-\d{2}\.csv"/);
  });
});
