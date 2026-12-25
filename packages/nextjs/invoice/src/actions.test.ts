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
  service: { create: vi.fn(), update: vi.fn(), issue: vi.fn(), issuanceCheck: vi.fn(), delete: vi.fn() },
  refresh: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@invoice-builder/nextjs-auth", () => ({
  createAuth: () => ({ requireSession: mocks.requireSession }),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { createInvoice, updateInvoice, issueInvoice, deleteInvoice } = createInvoiceActions(async () => mocks.service as never, false, "customer");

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
    mocks.service.create.mockResolvedValue({ ok: false, errors: { customerId: "chooseCustomer" } });
    await expect(createInvoice(undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "Choose a customer" },
      values: submitted("x"),
      lineItems: [],
    });
  });

  it("passes the submitted rows to the service and echoes them with the row errors", async () => {
    const rows = [{ description: "", quantity: "2", unitPrice: "5" }];
    const lineItemErrors = { 0: { description: "Description is required" } };
    mocks.service.create.mockResolvedValue({ ok: false, errors: {}, lineItemErrors: { 0: { description: "descriptionRequired" } } });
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
    mocks.service.update.mockResolvedValue({ ok: false, errors: { customerId: "chooseCustomer" } });
    await expect(updateInvoice("abc", undefined, form("x"))).resolves.toEqual({
      errors: { customerId: "Choose a customer" },
      values: submitted("x"),
      lineItems: [],
    });
  });

  it("passes the submitted rows to the service and returns the row errors", async () => {
    const rows = [{ description: "A", quantity: "0", unitPrice: "5" }];
    const lineItemErrors = { 0: { quantity: "Enter a quantity greater than 0 with at most 2 decimals" } };
    mocks.service.update.mockResolvedValue({ ok: false, errors: {}, lineItemErrors: { 0: { quantity: "quantity" } } });
    const data = form("x");
    data.set("lineItems", JSON.stringify(rows));
    await expect(updateInvoice("abc", undefined, data)).resolves.toMatchObject({ lineItemErrors, lineItems: rows });
    expect(mocks.service.update).toHaveBeenCalledWith("u1", "abc", submitted("x"), rows, []);
  });

  it("returns the stored draft's outstanding errors after a saved and a refused edit", async () => {
    const issues = { errors: { sellerName: "Seller name is required" }, lineItemErrors: {} };
    const found = { errors: { sellerName: "sellerNameRequired" }, lineItemErrors: {} };
    mocks.service.issuanceCheck.mockResolvedValue({ ok: false, reason: "incomplete", ...found });
    mocks.service.update.mockResolvedValue({ ok: true });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toMatchObject({ saved: true, issues });
    mocks.service.update.mockResolvedValue({ ok: false, errors: { customerId: "chooseCustomer" } });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toMatchObject({ issues });
    expect(mocks.service.issuanceCheck).toHaveBeenCalledWith("u1", "abc");
  });

  it("responds 404 when the invoice is missing or not owned", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, notFound: true });
    await expect(updateInvoice("abc", undefined, form("x"))).rejects.toThrow("NOT_FOUND");
  });
});

describe("updateInvoice refusals", () => {
  it("says an invoice is no longer a draft, without re-rendering the edit page", async () => {
    mocks.service.update.mockResolvedValue({ ok: false, notDraft: true });
    await expect(updateInvoice("abc", undefined, form("c2"))).resolves.toEqual({
      values: submitted("c2"),
      lineItems: [],
      lockedHref: "/invoices/abc",
    });
    expect(mocks.service.issuanceCheck).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(updateInvoice("abc", undefined, form("x"))).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.update).not.toHaveBeenCalled();
  });
});

describe("issueInvoice", () => {
  it("issues the signed-in user's invoice and re-renders, also when it was already issued", async () => {
    mocks.service.issue.mockResolvedValue({ ok: true, number: "INV-0001" });
    await expect(issueInvoice("abc")).resolves.toBeUndefined();
    expect(mocks.service.issue).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it.each(["incomplete", "not-draft"])("reports a %s refusal and re-renders the page", async (reason) => {
    mocks.service.issue.mockResolvedValue({ ok: false, reason });
    await expect(issueInvoice("abc")).resolves.toEqual({ refused: reason });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("responds 404 when the invoice is missing or not owned", async () => {
    mocks.service.issue.mockResolvedValue({ ok: false, reason: "not-found" });
    await expect(issueInvoice("abc")).rejects.toThrow("NOT_FOUND");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("reports and logs an issue that failed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("The invoice kept changing while it was being written");
    mocks.service.issue.mockRejectedValue(error);
    await expect(issueInvoice("abc")).resolves.toEqual({ refused: "failed" });
    expect(log).toHaveBeenCalledWith("Issuing an invoice failed", error);
    log.mockRestore();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(issueInvoice("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.issue).not.toHaveBeenCalled();
  });
});

describe("deleteInvoice", () => {
  it("deletes the signed-in user's draft and returns to the list", async () => {
    mocks.service.delete.mockResolvedValue({ ok: true });
    await expect(deleteInvoice("abc")).rejects.toThrow("REDIRECT:/invoices");
    expect(mocks.service.delete).toHaveBeenCalledWith("u1", "abc");
  });

  it("reports an invoice that is no longer a draft and re-renders the page", async () => {
    mocks.service.delete.mockResolvedValue({ ok: false, notDraft: true });
    await expect(deleteInvoice("abc")).resolves.toEqual({ refused: "not-draft" });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("responds 404 when the invoice is missing or not owned", async () => {
    mocks.service.delete.mockResolvedValue({ ok: false, notFound: true });
    await expect(deleteInvoice("abc")).rejects.toThrow("NOT_FOUND");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("reports and logs a delete that failed", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("down");
    mocks.service.delete.mockRejectedValue(error);
    await expect(deleteInvoice("abc")).resolves.toEqual({ refused: "failed" });
    expect(log).toHaveBeenCalledWith("Deleting an invoice failed", error);
    log.mockRestore();
  });

  it("does nothing without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(deleteInvoice("abc")).rejects.toThrow("REDIRECT:/login");
    expect(mocks.service.delete).not.toHaveBeenCalled();
  });
});
