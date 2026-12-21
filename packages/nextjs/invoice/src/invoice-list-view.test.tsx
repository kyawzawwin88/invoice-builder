import { render, screen, within } from "@testing-library/react";
import { InvoiceList, type InvoiceListItem } from "./invoice-list-view";

const row = (extra: Partial<InvoiceListItem> = {}): InvoiceListItem => ({
  id: "a1",
  customerId: "c1",
  customerName: "Acme",
  date: new Date("2026-03-04T00:00:00Z"),
  status: "due-soon",
  currency: "USD",
  totals: { subtotal: 10000, tax: 800, total: 10800 },
  ...extra,
});

const cells = (el: HTMLElement) => within(el).getAllByRole("cell").map((cell) => cell.textContent);

describe("InvoiceList", () => {
  it("shows customer, number placeholder, date, total and status for each invoice, in the order given", () => {
    render(<InvoiceList rows={[row(), row({ id: "b2", customerName: "Beta", number: "INV-9", status: "paid", currency: "JPY", totals: { subtotal: 500, tax: 0, total: 500 } })]} />);
    const [, first, second] = screen.getAllByRole("row");
    expect(within(first).getByRole("rowheader").textContent).toBe("Acme");
    expect(cells(first)).toEqual(["—", "Mar 4, 2026", "$108.00", "Due soon"]);
    expect(within(second).getByRole("rowheader").textContent).toBe("Beta");
    expect(cells(second)).toEqual(["INV-9", "Mar 4, 2026", "¥500", "Paid"]);
  });

  it("titles the list, labels its columns and opens each invoice from its customer name", () => {
    render(<InvoiceList rows={[row()]} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Invoices");
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Customer",
      "Invoice number",
      "Date",
      "Total",
      "Status",
    ]);
    expect(screen.getByRole("link", { name: "Acme" }).getAttribute("href")).toBe("/invoices/a1/edit");
  });

  it("badges each status with its own tone", () => {
    render(<InvoiceList rows={[row({ status: "overdue" })]} />);
    expect(screen.getByText("Overdue").className).toContain("ib-badge--critical");
  });

  it("says there are no invoices and offers the new-invoice form", () => {
    render(<InvoiceList rows={[]} actions={<span>composed actions</span>} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("No invoices yet");
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe("/invoices/new");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("composed actions")).toBeTruthy();
  });
});
