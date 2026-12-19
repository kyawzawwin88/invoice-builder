import { render, screen, within } from "@testing-library/react";
import { CustomerInvoices } from "./customer-invoices-view";
import type { InvoiceRow } from "./status";

const invoices: InvoiceRow[] = [
  { id: "b2", status: "overdue", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 40 },
  { id: "a1", status: "draft", createdAt: new Date("2026-01-01T00:00:00Z"), amount: 0 },
];

describe("CustomerInvoices", () => {
  it("lists invoices in the given order with a labelled badge and edit link", () => {
    render(<CustomerInvoices invoices={invoices} currency="EUR" />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByRole("link").getAttribute("href")).toBe("/invoices/b2/edit");
    expect(within(rows[0]).getByText("Mar 1, 2026")).toBeTruthy();
    expect(within(rows[0]).getByText("Overdue").className).toContain("ib-badge--critical");
    expect(within(rows[1]).getByText("Draft").className).toContain("ib-badge--neutral");
    expect(within(rows[1]).getByText("€0.00")).toBeTruthy();
  });

  it("shows totals in the customer's currency, equal to the sums over the listed invoices", () => {
    render(<CustomerInvoices invoices={invoices} currency="EUR" />);
    expect(screen.getByText("Total outstanding").nextElementSibling?.textContent).toBe("€40.00");
    expect(screen.getByText("Total overdue").nextElementSibling?.textContent).toBe("€40.00");
  });

  it("shows 0 totals and an empty message when there are no invoices", () => {
    render(<CustomerInvoices invoices={[]} currency="USD" />);
    expect(screen.getByText("No invoices yet")).toBeTruthy();
    expect(screen.getByText("Total outstanding").nextElementSibling?.textContent).toBe("$0.00");
    expect(screen.getByText("Total overdue").nextElementSibling?.textContent).toBe("$0.00");
    expect(screen.queryByRole("table")).toBeNull();
  });
});
