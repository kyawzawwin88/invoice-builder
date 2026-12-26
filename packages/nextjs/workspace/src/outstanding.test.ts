import type { InvoiceRow } from "@invoice-builder/nextjs-invoice/status";
import { outstandingByCustomer } from "./outstanding";

const row = (currency: string, balance: number): InvoiceRow => ({
  id: `${currency}-${balance}`,
  status: "issued",
  createdAt: new Date(),
  currency,
  total: balance,
  balance,
});

describe("outstandingByCustomer", () => {
  it("totals each customer per currency, default first, worded with codes and precision", () => {
    const rows = new Map([["abc", [row("JPY", 5000), row("USD", 6000)]]]);
    const [totals] = outstandingByCustomer([{ id: "ABC", currency: "USD" }], rows).values();
    expect(totals?.map((total) => [total.currency, total.amount, total.text.replace("\u00a0", " ")])).toEqual([
      ["USD", 6000, "USD 60.00"],
      ["JPY", 5000, "JPY 5,000"],
    ]);
  });

  it("shows 0 in the default currency for a customer who owes nothing", () => {
    const totals = outstandingByCustomer([{ id: "abc", currency: "SGD" }], new Map()).get("abc");
    expect(totals).toEqual([{ currency: "SGD", amount: 0, text: "SGD\u00a00.00" }]);
  });
});
