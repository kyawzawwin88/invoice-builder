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

const show = async () => render((await pages.InvoicesPage()) as ReactNode);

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
    expect(screen.getByRole("link", { name: "Unknown customer" }).getAttribute("href")).toBe("/invoices/i1/edit");
  });

  it("shows the empty state and links to the new-invoice form", async () => {
    await show();
    expect(screen.getByText("No invoices yet")).toBeTruthy();
    for (const link of screen.getAllByRole("link", { name: "New invoice" })) {
      expect(link.getAttribute("href")).toBe("/invoices/new");
    }
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.InvoicesPage()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listInvoices).not.toHaveBeenCalled();
  });
});
