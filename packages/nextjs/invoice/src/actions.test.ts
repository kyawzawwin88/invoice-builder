import { createInvoiceActions } from "./actions";

/** What `readFields` yields when only the customer id is submitted. */
const submitted = (customerId: string) => ({
  sellerName: "",
  sellerBillingAddress: "",
  customerId,
  currency: "",
  paymentTerms: "",
  billingAddress: "",
  taxRate: "",
  language: "",
  reminderSchedule: "",
});

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  service: { create: vi.fn(), update: vi.fn(), issuanceCheck: vi.fn() },
}));

vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { createInvoice, updateInvoice } = createInvoiceActions(async () => mocks.service as never);

function form(customerId: string) {
  const data = new FormData();
  data.set("customerId", customerId);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSession.mockResolvedValue({ userId: "u1", email: "a@b.co" });
  mocks.service.issuanceCheck.mockResolvedValue({ ok: true });
});

describe("createInvoice", () => {
  it("creates for the signed-in user and redirects to the edit page", async () => {
    mocks.service.create.mockResolvedValue({ ok: true, id: "abc" });
    await expect(createInvoice(undefined, form("c1"))).rejects.toThrow(
      "REDIRECT:/invoices/abc/edit",
    );
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("c1"), [], []);
  });

  it("returns errors and the entered values", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: { customerId: "bad" } });
    await expect(createInvoice(undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "bad" },
      values: submitted("x"),
      lineItems: [],
    });
  });

  it("passes the submitted rows to the service and echoes them with the row errors", async () => {
    const rows = [{ description: "", quantity: "2", unitPrice: "5" }];
    const lineItemErrors = { 0: { description: "Description is required" } };
    mocks.service.create.mockResolvedValue({ ok: false, errors: {}, lineItemErrors });
    const data = form("x");
    data.set("lineItems", JSON.stringify(rows));
    await expect(createInvoice(undefined, data)).resolves.toMatchObject({ lineItemErrors, lineItems: rows });
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("x"), rows, []);
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(createInvoice(undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.create).not.toHaveBeenCalled();
  });
});

describe("record selection", () => {
  it("passes the submitted ids on create and update and returns the refused ones", async () => {
    mocks.service.create.mockResolvedValue({ ok: false, errors: {}, lineItemErrors: {}, invalidRecordIds: ["r1"] });
    mocks.service.update.mockResolvedValue({ ok: false, errors: {}, lineItemErrors: {}, invalidRecordIds: ["r2"] });
    const data = form("c1");
    data.set("selectedRecordIds", JSON.stringify(["r1", "r2"]));
    await expect(createInvoice(undefined, data)).resolves.toMatchObject({ invalidRecordIds: ["r1"] });
    await expect(updateInvoice("abc", undefined, data)).resolves.toMatchObject({ invalidRecordIds: ["r2"] });
    expect(mocks.service.create).toHaveBeenCalledWith("u1", submitted("c1"), [], ["r1", "r2"]);
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("c1"), [], ["r1", "r2"]);
  });
});

describe("updateInvoice", () => {
  it("reports a saved edit with the saved values", async () => {
    mocks.service.update.mockResolvedValue({ ok: true });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toEqual({
      values: submitted("c2"),
      lineItems: [],
      saved: true,
    });
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("c2"), [], []);
  });

  it("returns errors and the entered values", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, errors: { customerId: "bad" } });
    await expect(updateInvoice("abc", undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "bad" },
      values: submitted("x"),
      lineItems: [],
    });
  });

  it("passes the submitted rows to the service and returns the row errors", async () => {
    const rows = [{ description: "A", quantity: "0", unitPrice: "5" }];
    const lineItemErrors = { 0: { quantity: "bad" } };
    mocks.service.update.mockResolvedValue({ ok: false, errors: {}, lineItemErrors });
    const data = form("x");
    data.set("lineItems", JSON.stringify(rows));
    await expect(updateInvoice("abc", undefined, data)).resolves.toMatchObject({ lineItemErrors, lineItems: rows });
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("x"), rows, []);
  });

  it("returns the stored draft's outstanding errors after a saved and a refused edit", async () => {
    const issues = { errors: { sellerName: "Seller name is required" }, lineItemErrors: {} };
    mocks.service.issuanceCheck.mockResolvedValue({ ok: false, reason: "incomplete", ...issues });
    mocks.service.update.mockResolvedValue({ ok: true });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toMatchObject({ saved: true, issues });
    mocks.service.update.mockResolvedValue({ ok: false, errors: { customerId: "bad" } });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toMatchObject({ issues });
    expect(mocks.service.issuanceCheck).toHaveBeenCalledWith("u1", "abc");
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
