import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("workspace new invoice page", () => {
  it("links to the new-invoice page from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe(
      "/invoices/new",
    );
  });

  it("renders an empty editor with the signed-in user's customers", async () => {
    render((await pages.NewInvoicePage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.list).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("New invoice");
    expect(screen.getByText("editor create-action [] Acme,Beta Create draft rows:none total:none")).toBeTruthy();
  });

  it.each([
    ["c1", "[c1]"],
    ["someone-else", "[]"],
  ])("fills in the customer from ?customer=%s only when it is one of the user's", async (customer, initial) => {
    mocks.list.mockResolvedValue([{ id: "c1", name: "Acme" }]);
    render((await pages.NewInvoicePage({ searchParams: Promise.resolve({ customer }) })) as ReactNode);
    expect(screen.getByText(`editor create-action ${initial} Acme Create draft rows:none total:none`)).toBeTruthy();
  });

});

describe("workspace edit invoice page", () => {
  it("renders the saved draft with the customers", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getInvoice).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.list).toHaveBeenCalledWith("u1", "c1");
    expect(screen.getByText("editor update:abc [c1] Acme,Beta Save draft rows:0 total:none")).toBeTruthy();
  });

  it("opens the editor with the draft's stored rows", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    mocks.getLineItems.mockResolvedValue([
      { description: "A", quantity: "1", unitPrice: "2" },
      { description: "B", quantity: "3", unitPrice: "4" },
    ]);
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getLineItems).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/Save draft rows:2/)).toBeTruthy();
  });

  it("opens the editor with the draft's stored totals", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    mocks.getTotals.mockResolvedValue({ subtotal: 100, tax: 8, total: 108 });
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getTotals).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/total:108/)).toBeTruthy();
  });

  it("gives the editor the stored draft's outstanding issuance errors", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    const errors = { sellerName: "Seller name is required" };
    mocks.issuanceCheck.mockResolvedValue({ ok: false, reason: "incomplete", errors, lineItemErrors: {} });
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.issuanceCheck).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/issues:sellerName$/)).toBeTruthy();
  });
});

describe("workspace edit invoice page review link", () => {
  const open = async (check: object) => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    mocks.issuanceCheck.mockResolvedValue(check);
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    return screen.queryByRole("link", { name: "Review saved draft" });
  };

  it.each([
    ["ready", { ok: true }],
    ["incomplete", { ok: false, reason: "incomplete", errors: {}, lineItemErrors: {} }],
  ])("links a %s draft to its detail page", async (_name, check) => {
    expect((await open(check))?.getAttribute("href")).toBe("/invoices/abc");
  });

  it("sends an invoice that is no longer a draft to its detail page, reading nothing more", async () => {
    await expect(open({ ok: false, reason: "not-draft" })).rejects.toThrow("REDIRECT:/invoices/abc");
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.getLineItems).not.toHaveBeenCalled();
  });
});

describe("workspace edit invoice page email step", () => {
  it("offers the email step with the customer's contacts", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "c1");
    expect(screen.getByRole("button", { name: "Send invoice email" })).toBeTruthy();
    expect(screen.getByText(/goes to ap@acme.test/)).toBeTruthy();
  });

  it("leaves out the email step when the customer is gone", async () => {
    mocks.getInvoice.mockResolvedValue({ customerId: "c1" });
    mocks.getContacts.mockResolvedValue(null);
    render((await pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(screen.queryByRole("button", { name: "Send invoice email" })).toBeNull();
  });

  it("responds 404 when the draft is missing or not owned", async () => {
    mocks.getInvoice.mockResolvedValue(null);
    await expect(pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.NewInvoicePage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    await expect(pages.EditInvoicePage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
