import { deleteCustomer } from "./actions";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  remove: vi.fn(),
  hasInvoicesForCustomer: vi.fn(),
}));

vi.mock("../../domains/identity/auth", () => ({ auth: { requireSession: mocks.requireSession } }));
vi.mock("../../domains/customer/runtime", () => ({
  getCustomerService: async () => ({ remove: mocks.remove }),
}));
vi.mock("../../domains/invoice/runtime", () => ({
  getInvoiceService: async () => ({ hasInvoicesForCustomer: mocks.hasInvoicesForCustomer }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
});

describe("deleteCustomer", () => {
  it("deletes a customer without invoices and returns to the list", async () => {
    mocks.remove.mockResolvedValue("deleted");
    await expect(deleteCustomer("ABC")).rejects.toThrow("REDIRECT:/customers");
    expect(mocks.remove).toHaveBeenCalledWith("u1", "ABC", expect.any(Function));
  });

  it("asks the invoice domain, with the lowercase id, whether the customer has invoices", async () => {
    mocks.hasInvoicesForCustomer.mockResolvedValue(true);
    mocks.remove.mockImplementation(async (_o: string, _i: string, has: () => Promise<boolean>) =>
      (await has()) ? "hasInvoices" : "deleted",
    );
    await expect(deleteCustomer("ABC")).rejects.toThrow("REDIRECT:/customers/ABC?delete=refused");
    expect(mocks.hasInvoicesForCustomer).toHaveBeenCalledWith("u1", "abc");
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.remove.mockResolvedValue("notFound");
    await expect(deleteCustomer("abc")).rejects.toThrow("NOT_FOUND");
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(deleteCustomer("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
