import { createInvoice, updateInvoice } from "./actions";

const mocks = vi.hoisted(() => ({
  bindCustomerOwnership: vi.fn(),
  createInvoice: vi.fn(),
  updateInvoice: vi.fn(),
  getCustomer: vi.fn(),
  ownership: undefined as unknown as (ownerId: string, customerId: string) => Promise<boolean>,
}));

vi.mock("../../domains/invoice/runtime", () => ({
  bindCustomerOwnership: (owns: unknown) => {
    mocks.ownership = owns as typeof mocks.ownership;
    mocks.bindCustomerOwnership(owns);
  },
}));
vi.mock("../../domains/invoice/actions", () => ({
  createInvoice: mocks.createInvoice,
  updateInvoice: mocks.updateInvoice,
}));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({ get: mocks.getCustomer }),
}));

function form(customerId: string) {
  const data = new FormData();
  data.set("customerId", customerId);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("customer ownership port", () => {
  it("is true only when the customer service finds the owner's customer", async () => {
    mocks.createInvoice.mockResolvedValue({ errors: {}, values: {} });
    await createInvoice(undefined, form("c1"));
    expect(mocks.bindCustomerOwnership).toHaveBeenCalledOnce();

    mocks.getCustomer.mockResolvedValueOnce({ name: "Acme" });
    expect(await mocks.ownership("u1", "c1")).toBe(true);
    expect(mocks.getCustomer).toHaveBeenCalledWith("u1", "c1");

    mocks.getCustomer.mockResolvedValueOnce(null);
    expect(await mocks.ownership("u1", "other")).toBe(false);
  });
});

describe("createInvoice", () => {
  it("wires ownership and delegates to the invoice domain", async () => {
    const state = { values: { customerId: "c1" } };
    mocks.createInvoice.mockResolvedValue(state);
    await expect(createInvoice(undefined, form("c1"))).resolves.toBe(state);
    expect(mocks.bindCustomerOwnership).toHaveBeenCalledOnce();
    expect(mocks.createInvoice).toHaveBeenCalledWith(undefined, form("c1"));
  });
});

describe("updateInvoice", () => {
  it("wires ownership and delegates to the invoice domain", async () => {
    const state = { values: { customerId: "c2" }, saved: true };
    mocks.updateInvoice.mockResolvedValue(state);
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toBe(state);
    expect(mocks.bindCustomerOwnership).toHaveBeenCalledOnce();
    expect(mocks.updateInvoice).toHaveBeenCalledWith("abc", undefined, form("c2"));
  });
});
