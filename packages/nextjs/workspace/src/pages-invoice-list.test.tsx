import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

const invoice = (id: string, customerId: string, extra: Record<string, unknown> = {}) => ({
  id,
  customerId,
  date: new Date("2026-03-04T00:00:00Z"),
  status: "draft",
  currency: "USD",
  totals: { subtotal: 1000, tax: 0, total: 1000 },
  ...extra,
});

const page = (params: Record<string, string | string[]> = {}) =>
  pages.InvoicesPage({ searchParams: Promise.resolve(params) });
const show = async (params?: Record<string, string | string[]>) => render((await page(params)) as ReactNode);

describe("workspace invoice list page", () => {
  it("lists the signed-in user's invoices with the customer's name", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "c1", name: "Acme" },
      { id: "c2", name: "Beta" },
    ]);
    mocks.listInvoices.mockResolvedValue([invoice("i1", "c2", { number: "INV-1" }), invoice("i2", "c1")]);
    await show();
    expect(mocks.listInvoices).toHaveBeenCalledWith("u1");
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    const [, first, second] = screen.getAllByRole("row");
    expect(within(first).getByRole("rowheader").textContent).toBe("Beta");
    expect(within(first).getAllByRole("cell")[0].textContent).toBe("INV-1");
    expect(within(second).getByRole("rowheader").textContent).toBe("Acme");
    expect(within(second).getAllByRole("cell")[0].textContent).toBe("—");
  });

  it("names a customer that is no longer listed as unknown rather than hiding the invoice", async () => {
    mocks.listInvoices.mockResolvedValue([invoice("i1", "gone")]);
    await show();
    expect(screen.getByRole("link", { name: "Unknown customer" }).getAttribute("href")).toBe("/invoices/i1");
  });

});

describe("workspace invoice list page filtering and states", () => {
  it("shows and searches the name an issued invoice was issued with", async () => {
    mocks.listSummaries.mockResolvedValue([{ id: "c1", name: "Renamed" }]);
    mocks.listInvoices.mockResolvedValue([invoice("i1", "c1", { status: "issued", paymentStatus: "unpaid", customerName: "Acme" })]);
    await show({ q: "acme", status: "unpaid" });
    expect(screen.getByRole("link", { name: "Acme" }).getAttribute("href")).toBe("/invoices/i1");
    expect(screen.queryByText("Renamed")).toBeNull();
  });

  it("shows the empty state and links to the new-invoice form", async () => {
    await show();
    expect(screen.getByText("No invoices yet")).toBeTruthy();
    for (const link of screen.getAllByRole("link", { name: "New invoice" })) {
      expect(link.getAttribute("href")).toBe("/invoices/new");
    }
  });

  it("filters by the URL's search and status, newest first, and counts against all of the user's invoices", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "c1", name: "Acme" },
      { id: "c2", name: "Beta" },
    ]);
    mocks.listInvoices.mockResolvedValue([
      invoice("i1", "c1", { status: "overdue", number: "INV-2" }),
      invoice("i2", "c2", { status: "overdue" }),
      invoice("i3", "c1"),
      invoice("i4", "c1", { status: "overdue", number: "INV-1" }),
    ]);
    await show({ q: ["acme", "beta"], status: "overdue" });
    expect(screen.getAllByRole("link", { name: "Acme" }).map((link) => link.getAttribute("href"))).toEqual([
      "/invoices/i1",
      "/invoices/i4",
    ]);
    expect(screen.queryByRole("link", { name: "Beta" })).toBeNull();
    expect(screen.getByText(/Showing/).textContent).toContain("Showing 2 of 4");
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(page()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listInvoices).not.toHaveBeenCalled();
  });
});

describe("workspace invoice list links", () => {
  it("adds the app's own links to the toolbar", async () => {
    const linked = createTestPages("small-business", undefined, undefined, undefined, undefined, [
      { href: "/payment-records", label: "Review queue" },
    ]);
    mocks.listInvoices.mockResolvedValue([]);
    render((await linked.InvoicesPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Review queue" }).getAttribute("href")).toBe("/payment-records");
  });

  it("adds none for an app that passes none", async () => {
    mocks.listInvoices.mockResolvedValue([]);
    await show();
    expect(screen.queryByRole("link", { name: "Review queue" })).toBeNull();
  });
});
