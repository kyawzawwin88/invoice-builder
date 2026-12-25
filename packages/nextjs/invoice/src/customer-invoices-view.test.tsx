import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { CustomerInvoices } from "./customer-invoices-view";
import type { InvoiceRow } from "./status";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const overdue: InvoiceRow = {
  id: "b2",
  status: "overdue",
  paymentStatus: "partially-paid",
  createdAt: day("2026-03-01"),
  issuedAt: day("2026-03-02"),
  dueDate: day("2026-04-01"),
  daysOverdue: 12,
  currency: "EUR",
  total: 10000,
  balance: 4000,
};
const draft: InvoiceRow = { id: "a1", status: "draft", createdAt: day("2026-01-01"), currency: "EUR", total: 0, balance: 0 };

const show = (props: Partial<ComponentProps<typeof CustomerInvoices>> = {}) =>
  render(
    <CustomerInvoices locale={{ language: "en", term: "customer" }}
      invoices={[overdue, draft]}
      currency="EUR"
      lastStatementAt={null}
      newInvoiceHref="/invoices/new?customer=c1"
      {...props}
    />,
  );
const figure = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent);

describe("CustomerInvoices", () => {
  it("lists invoices in the given order with dates, status, amount and a link that opens the invoice", () => {
    show();
    const [first, second] = screen.getAllByRole("row").slice(1);
    expect(within(first).getByRole("link", { name: "Mar 1, 2026" }).getAttribute("href")).toBe("/invoices/b2");
    expect(cells(first)).toEqual(["Mar 2, 2026", "Apr 1, 2026", "Partially paid 12 days overdue", "€100.00", "€40.00"]);
    expect(within(first).getByText("12 days overdue").className).toContain("ib-badge--critical");
    expect(cells(second)).toEqual(["–", "–", "Draft", "€0.00", "–"]);
  });

  it.each([
    [1, "1 day overdue"],
    [0, "Overdue"],
    [undefined, "Overdue"],
  ])("words %s days overdue as %s", (daysOverdue, label) => {
    show({ invoices: [{ ...overdue, daysOverdue }] });
    expect(screen.getAllByRole("cell")[2].textContent).toBe(`Partially paid ${label}`);
  });

  it("sums up what is owed and highlights overdue invoices", () => {
    show({ invoices: [overdue, { ...overdue, id: "c3", status: "due-soon", balance: 1000 }, draft], lastStatementAt: day("2026-04-05") });
    expect(figure("Outstanding")).toBe("€50.00");
    expect(figure("Overdue (1)")).toBe("€40.00");
    expect(screen.getByText("Overdue (1)").parentElement?.className).toBe("ib-total--critical");
    expect(figure("Open invoices")).toBe("2");
    expect(figure("Last statement")).toBe("Apr 5, 2026");
  });

  it("shows each currency separately, the default first, without decimals for JPY", () => {
    const yen: InvoiceRow = { ...overdue, id: "j1", currency: "JPY", total: 5000, balance: 5000 };
    show({ invoices: [yen, { ...overdue, currency: "USD", balance: 6000 }], currency: "USD" });
    const amounts = screen.getByText("Outstanding").parentElement?.querySelectorAll("dd");
    expect([...(amounts ?? [])].map((amount) => amount.textContent)).toEqual(["$60.00", "¥5,000"]);
    expect(cells(screen.getAllByRole("row")[1]).slice(-2)).toEqual(["¥5,000", "¥5,000"]);
  });

  it("offers one primary action to invoice this customer", () => {
    show();
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe("/invoices/new?customer=c1");
    expect(screen.queryByRole("link", { name: "Create invoice" })).toBeNull();
  });

  it("explains the empty list and offers to create the first invoice", () => {
    show({ invoices: [] });
    expect(screen.getByText(/No invoices yet/)).toBeTruthy();
    expect(screen.getByRole("link").textContent).toBe("Create invoice");
    expect(figure("Overdue")).toBe("€0.00");
    expect(figure("Last statement")).toBe("Never");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("offers no new invoice when the customer cannot be invoiced", () => {
    show({ invoices: [], newInvoiceHref: undefined });
    expect(screen.queryByRole("link")).toBeNull();
  });
});
