const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  customerRuntime: vi.fn(),
  invoiceRuntime: vi.fn(),
  statementRuntime: vi.fn(),
  paymentsRuntime: vi.fn(),
  portalRuntime: vi.fn(),
  payInvoice: vi.fn(),
  setStatus: vi.fn(),
  customerRecords: vi.fn(),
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
vi.mock("@invoice-builder/nextjs-customer-records", () => ({
  createCustomerRecords: mocks.customerRecords,
  createRecordsRuntime: () => ({ getRecordService: vi.fn() }),
}));
vi.mock("@invoice-builder/nextjs-invoice", () => ({
  createInvoiceRuntime: mocks.invoiceRuntime.mockImplementation(() => ({
    getInvoiceService: async () => ({ listForCustomer: mocks.listForCustomer, setStatus: mocks.setStatus }),
    getInvoicePdfService: async () => "invoice-pdf-service",
  })),
}));

vi.mock("@invoice-builder/nextjs-statement", () => ({
  createStatementRuntime: mocks.statementRuntime.mockImplementation(() => ({
    getStatementService: async () => "statement-service",
  })),
}));
vi.mock("@invoice-builder/nextjs-payments", () => ({
  createPaymentsRuntime: mocks.paymentsRuntime.mockImplementation(() => ({
    getPaymentsService: async () => ({ payInvoice: mocks.payInvoice }),
  })),
}));
vi.mock("@invoice-builder/nextjs-client-portal", () => ({
  createPortalRuntime: mocks.portalRuntime.mockImplementation(() => ({ getPortalService: async () => "portal-service" })),
}));
vi.mock("@invoice-builder/nextjs-notification", () => ({ createNotifier: () => "notifier" }));

import { createWorkspaceServices } from "./services";

describe("createWorkspaceServices", () => {
  it("scopes both runtimes to the injected app id", async () => {
    const services = await createWorkspaceServices("small-business");
    expect(mocks.customerRuntime).toHaveBeenCalledWith("small-business");
    expect(mocks.invoiceRuntime).toHaveBeenCalledWith("small-business", expect.any(Function), undefined, expect.any(Function));
    await expect(services.getInvoiceService()).resolves.toHaveProperty("listForCustomer");
    await expect(services.getStatementService()).resolves.toBe("statement-service");
    await expect(services.getInvoicePdfService()).resolves.toBe("invoice-pdf-service");
    expect(mocks.statementRuntime).toHaveBeenCalledWith("small-business", expect.any(Function));
    await expect(services.getCustomerService()).resolves.toHaveProperty("get");
    await expect(services.getSyncService()).resolves.toBe("sync-service");
  });

  it("wires the app's record selection into the invoice domain, and none without one", () => {
    const selection = { kind: "work", match: { field: "status", value: "Done" } };
    const services = createWorkspaceServices("recruitment", selection as never);
    expect(services.listSelectable).toEqual(expect.any(Function));
    expect(mocks.invoiceRuntime.mock.calls.at(-1)?.[2]).toBe(services.listSelectable);
    expect(createWorkspaceServices("freelancers").listSelectable).toBeUndefined();
  });

});

describe("createWorkspaceServices ownership ports", () => {
  it("gives payments the same customer ownership check as invoices", async () => {
    const services = createWorkspaceServices("freelancers");
    await expect(services.getPaymentsService()).resolves.toHaveProperty("payInvoice");
    const [appId, ownsCustomer] = mocks.paymentsRuntime.mock.calls.at(-1) ?? [];
    expect(appId).toBe("freelancers");
    mocks.get.mockResolvedValueOnce({ name: "Acme" });
    expect(await ownsCustomer("u1", "c1")).toBe(true);
  });

  it("keeps records of the app's kinds only on customers the owner has", () => {
    const kinds = [{ kind: "placement", title: "Placements", noun: "placement", fields: [] }];
    mocks.customerRecords.mockReturnValue("customer-records");
    expect(createWorkspaceServices("recruitment").customerRecords(kinds)).toBe("customer-records");
    const ownsCustomer = mocks.invoiceRuntime.mock.calls.at(-1)?.[1];
    expect(mocks.customerRecords).toHaveBeenCalledWith("recruitment", kinds, ownsCustomer);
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

  it("gives issuing the customer's current name for that owner, or none", async () => {
    createWorkspaceServices("freelancers");
    const customerName = mocks.invoiceRuntime.mock.calls.at(-1)?.[3];
    mocks.get.mockResolvedValueOnce({ name: "Acme" });
    expect(await customerName("u1", "c1")).toBe("Acme");
    expect(mocks.get).toHaveBeenCalledWith("u1", "c1");
    mocks.get.mockResolvedValueOnce(null);
    expect(await customerName("u1", "gone")).toBeNull();
  });
});

describe("createWorkspaceServices client portal", () => {
  const portPorts = () => {
    const services = createWorkspaceServices("freelancers");
    return { services, ports: mocks.portalRuntime.mock.calls.at(-1)?.[1] };
  };

  it("is scoped to the app and reads the same customer subject as the statement", async () => {
    const { services, ports } = portPorts();
    await expect(services.getPortalService()).resolves.toBe("portal-service");
    expect(mocks.portalRuntime).toHaveBeenLastCalledWith("freelancers", expect.any(Object));
    expect(ports.loadSubject).toBe(mocks.statementRuntime.mock.calls.at(-1)?.[1]);
  });

  it("pays through the payments service and marks the invoice paid through the invoice service", async () => {
    const { ports } = portPorts();
    mocks.payInvoice.mockResolvedValue({ status: "succeeded" });
    mocks.setStatus.mockResolvedValue(true);
    const request = { customerId: "c1", invoiceId: "i1", amountMinor: 100, currency: "USD", setupToken: "tok_a" };
    expect(await ports.payInvoice("u1", request)).toEqual({ status: "succeeded" });
    expect(mocks.payInvoice).toHaveBeenCalledWith("u1", request);
    expect(await ports.markPaid("u1", "i1")).toBe(true);
    expect(mocks.setStatus).toHaveBeenCalledWith("u1", "i1", "paid");
  });
});

describe("createWorkspaceServices statement subject", () => {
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
