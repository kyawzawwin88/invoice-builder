const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  customerRuntime: vi.fn(),
  invoiceRuntime: vi.fn(),
}));

vi.mock("@invoice-builder/nextjs-customer", () => ({
  createCustomerRuntime: mocks.customerRuntime.mockImplementation(() => ({
    getCustomerService: async () => ({ get: mocks.get }),
  })),
}));
vi.mock("@invoice-builder/nextjs-invoice", () => ({
  createInvoiceRuntime: mocks.invoiceRuntime.mockImplementation(() => ({
    getInvoiceService: async () => "invoice-service",
  })),
}));

vi.mock("@invoice-builder/nextjs-notification", () => ({ createNotifier: () => "notifier" }));

import { createWorkspaceServices } from "./services";

describe("createWorkspaceServices", () => {
  it("scopes both runtimes to the injected app id", async () => {
    const services = await createWorkspaceServices("small-business");
    expect(mocks.customerRuntime).toHaveBeenCalledWith("small-business");
    expect(mocks.invoiceRuntime).toHaveBeenCalledWith("small-business", expect.any(Function));
    await expect(services.getInvoiceService()).resolves.toBe("invoice-service");
    await expect(services.getCustomerService()).resolves.toHaveProperty("get");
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
});
