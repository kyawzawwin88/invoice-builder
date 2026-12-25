import { openInvoiceContent } from "./open-invoices";
import { row } from "./test-support";

describe("openInvoiceContent", () => {
  const usd = (amount: number) => [{ currency: "USD", amount }];

  it("lists due-soon and overdue invoices oldest first, never drafts or paid, and totals them", () => {
    const content = openInvoiceContent(
      [row("late", "due-soon", 5025, "2026-02-10"), row("paid", "paid", 900), row("old", "overdue", 10000, "2026-01-05"), row("draft", "draft", 7)],
      "USD",
    );
    expect(content.invoices).toEqual([
      { id: "old", createdAt: "2026-01-05", status: "overdue", currency: "USD", amount: 10000 },
      { id: "late", createdAt: "2026-02-10", status: "due-soon", currency: "USD", amount: 5025 },
    ]);
    expect(content.balances).toEqual(usd(15025));
  });

  it("totals each currency separately, the default first", () => {
    const content = openInvoiceContent([row("y", "issued", 5000, "2026-02-01", "JPY"), row("u", "issued", 6000)], "USD");
    expect(content.balances).toEqual([...usd(6000), { currency: "JPY", amount: 5000 }]);
    expect(content.invoices.map((line) => line.currency)).toEqual(["JPY", "USD"]);
  });

  it("counts an issued invoice as open", () => {
    const content = openInvoiceContent([row("new", "issued", 4)], "USD");
    expect(content.invoices).toMatchObject([{ id: "new", status: "issued", amount: 4 }]);
  });

  it("is empty with a zero balance in the default currency when nothing is open", () => {
    expect(openInvoiceContent([row("p", "paid", 5)], "SGD")).toEqual({ invoices: [], balances: [{ currency: "SGD", amount: 0 }] });
  });
});
