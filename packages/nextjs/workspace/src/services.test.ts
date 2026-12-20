const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  customerRuntime: vi.fn(),
  invoiceRuntime: vi.fn(),
  statementRuntime: vi.fn(),
  paymentsRuntime: vi.fn(),
  getDetail: vi.fn(),
  getContacts: vi.fn(),
  listForCustomer: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-customer", () => ({
  createCustomerRuntime: mocks.customerRuntime.mockImplementation(() => ({
    getSyncService: async () => "sync-service",
    getCustomerService: async () => ({
      get: mocks.get,
      getDetail: mocks.getDetail,
      getContacts: mocks.getContacts,
    }),
  })),
}));
vi.mock("@invoice-builder/nextjs-invoice", () => ({
  createInvoiceRuntime: mocks.invoiceRuntime.mockImplementation(() => ({
    getInvoiceService: async () => ({ listForCustomer: mocks.listForCustomer }),
  })),
}));

vi.mock("@invoice-builder/nextjs-statement", () => ({
  createStatementRuntime: mocks.statementRuntime.mockImplementation(() => ({
    getStatementService: async () => "statement-service",
  })),
}));
vi.mock("@invoice-builder/nextjs-payments", () => ({
  createPaymentsRuntime: mocks.paymentsRuntime.mockImplementation(() => ({
    getPaymentsService: async () => "payments-service",
  })),
}));
vi.mock("@invoice-builder/nextjs-notification", () => ({ createNotifier: () => "notifier" }));

import { createWorkspaceServices } from "./services";

describe("createWorkspaceServices", () => {
  it("scopes both runtimes to the injected app id", async () => {
    const services = await createWorkspaceServices("small-business");
    expect(mocks.customerRuntime).toHaveBeenCalledWith("small-business");
    expect(mocks.invoiceRuntime).toHaveBeenCalledWith("small-business", expect.any(Function));
    await expect(services.getInvoiceService()).resolves.toHaveProperty("listForCustomer");
    await expect(services.getStatementService()).resolves.toBe("statement-service");
    expect(mocks.statementRuntime).toHaveBeenCalledWith("small-business", expect.any(Function));
    await expect(services.getCustomerService()).resolves.toHaveProperty("get");
    await expect(services.getSyncService()).resolves.toBe("sync-service");
  });

  it("gives payments the same customer ownership check as invoices", async () => {
    const services = createWorkspaceServices("freelancers");
    await expect(services.getPaymentsService()).resolves.toBe("payments-service");
    const [appId, ownsCustomer] = mocks.paymentsRuntime.mock.calls.at(-1) ?? [];
    expect(appId).toBe("freelancers");
    mocks.get.mockResolvedValueOnce({ name: "Acme" });
    expect(await ownsCustomer("u1", "c1")).toBe(true);
  });

  it("creates the notifier lazily so apps without email settings still start", () => {
    expect(createWorkspaceServices("freelancers").getNotifier()).toBe("notifier");
  });

  it("owns a customer only when the customer service finds it for that owner", async () => {
    createWorkspaceServices("freelancers");
    const ownsCustomer = mocks.invoiceRuntime.mock.calls.at(-1)?.[1];
    mocks.get.mockResolvedValueOnce({ name: "Acme" });
    expect(await ownsCustomer("u1", "c1")).toBe(true);
    expect(mocks.get).toHaveBeenCalledWith("u1", "c1");
    mocks.get.mockResolvedValueOnce(null);
    expect(await ownsCustomer("u1", "other")).toBe(false);
  });

  describe("statement subject", () => {
    const rows = [{ id: "i1", status: "overdue", createdAt: new Date(), amount: 0 }];
    const subjectLoader = () => {
      createWorkspaceServices("freelancers");
      return mocks.statementRuntime.mock.calls.at(-1)?.[1] as (o: string, c: string) => Promise<unknown>;
    };
    beforeEach(() => {
      mocks.getDetail.mockResolvedValue({ values: { defaultCurrency: "EUR" }, archived: false });
      mocks.listForCustomer.mockResolvedValue(rows);
    });

    it("is null for a customer the owner does not have, so nothing is read for it", async () => {
      mocks.getDetail.mockResolvedValue(null);
      mocks.getContacts.mockResolvedValue(null);
      expect(await subjectLoader()("u1", "other")).toBeNull();
      expect(mocks.listForCustomer).not.toHaveBeenCalled();
    });

    it("reads invoices by the lowercase id and picks the contact invoiced To as the recipient", async () => {
      mocks.getContacts.mockResolvedValue({
        name: "Acme",
        billingEmail: "billing@acme.test",
        contacts: [
          { id: "1", name: "Cc", email: "cc@acme.test", role: "", recipient: "cc" },
          { id: "2", name: "To", email: "to@acme.test", role: "", recipient: "to" },
        ],
      });
      expect(await subjectLoader()("u1", "ABC")).toEqual({
        customerName: "Acme",
        currency: "EUR",
        invoices: rows,
        recipient: "to@acme.test",
      });
      expect(mocks.getDetail).toHaveBeenCalledWith("u1", "ABC");
      expect(mocks.listForCustomer).toHaveBeenCalledWith("u1", "abc");
    });

    it("falls back to the customer's own email, then to no recipient", async () => {
      mocks.getContacts.mockResolvedValue({ name: "Acme", billingEmail: "billing@acme.test", contacts: [] });
      expect(await subjectLoader()("u1", "abc")).toMatchObject({ recipient: "billing@acme.test" });
      mocks.getContacts.mockResolvedValue({ name: "Acme", billingEmail: "", contacts: [] });
      expect(await subjectLoader()("u1", "abc")).toMatchObject({ recipient: null });
    });
  });
});
