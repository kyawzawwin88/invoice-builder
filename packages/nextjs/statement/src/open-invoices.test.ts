import { openInvoiceContent } from "./open-invoices";
import { row } from "./test-support";

describe("openInvoiceContent", () => {
  it("lists due-soon and overdue invoices oldest first, never drafts or paid, and totals them", () => {
    const content = openInvoiceContent([
      row("late", "due-soon", 50.25, "2026-02-10"),
      row("paid", "paid", 900),
      row("old", "overdue", 100, "2026-01-05"),
      row("draft", "draft", 7),
    ]);
    expect(content.invoices).toEqual([
      { id: "old", createdAt: "2026-01-05", status: "overdue", amount: 100 },
      { id: "late", createdAt: "2026-02-10", status: "due-soon", amount: 50.25 },
    ]);
    expect(content.balance).toBe(150.25);
  });

  it("counts an issued invoice as open", () => {
    const content = openInvoiceContent([row("new", "issued", 4)]);
    expect(content).toEqual({ invoices: [{ id: "new", createdAt: expect.any(String), status: "issued", amount: 4 }], balance: 4 });
  });

  it("is empty with a zero balance when nothing is open", () => {
    expect(openInvoiceContent([row("p", "paid", 5)])).toEqual({ invoices: [], balance: 0 });
  });

  it("totals 0 while invoices carry no amounts", () => {
    expect(openInvoiceContent([row("a", "overdue", 0), row("b", "due-soon", 0)]).balance).toBe(0);
  });
});
