import { createInvoice, updateInvoice } from "./actions";

/** What `readFields` yields when only the customer id is submitted. */
const submitted = (customerId: string) => ({
  customerId,
  currency: "",
  paymentTerms: "",
  billingAddress: "",
});

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  service: { create: vi.fn(), update: vi.fn() },
  getCustomer: vi.fn(),
  ownership: undefined as unknown as (ownerId: string, customerId: string) => Promise<boolean>,
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("../../domains/invoice/runtime", () => ({
  getInvoiceService: async (_env: unknown, owns: unknown) => {
    mocks.ownership = owns as typeof mocks.ownership;
    return mocks.service;
  },
}));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({ get: mocks.getCustomer }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

function form(customerId: string) {
  const data = new FormData();
  data.set("customerId", customerId);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("createInvoice", () => {
  it("creates for the signed-in user and redirects to the edit page", async () => {
    mocks.service.create.mockResolvedValue({ ok: true, id: "abc" });
    await expect(createInvoice(undefined, form("c1"))).rejects.toThrow(
      "REDIRECT:/invoices/abc/edit",
    );
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("c1"));
  });

  it("returns errors and the entered values", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: { customerId: "bad" } });
    await expect(createInvoice(undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "bad" },
      values: submitted("x"),
    });
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(createInvoice(undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.create).not.toHaveBeenCalled();
  });
});

describe("customer ownership port", () => {
  it("is true only when the customer service finds the owner's customer", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: {} });
    await createInvoice(undefined, form("c1"));

    mocks.getCustomer.mockResolvedValueOnce({ name: "Acme" });
    expect(await mocks.ownership("u1", "c1")).toBe(true);
    expect(mocks.getCustomer).toHaveBeenCalledWith("u1", "c1");

    mocks.getCustomer.mockResolvedValueOnce(null);
    expect(await mocks.ownership("u1", "other")).toBe(false);
  });
});

describe("updateInvoice", () => {
  it("reports a saved edit with the saved values", async () => {
    mocks.service.update.mockResolvedValue({ ok: true });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toEqual({
      values: submitted("c2"),
      saved: true,
    });
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("c2"));
  });

  it("returns errors and the entered values", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, errors: { customerId: "bad" } });
    await expect(updateInvoice("abc", undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "bad" },
      values: submitted("x"),
    });
  });

  it("responds 404 when the invoice is missing or not owned", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, notFound: true });
    await expect(updateInvoice("abc", undefined, form("x"))).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(updateInvoice("abc", undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.update).not.toHaveBeenCalled();
  });
});
