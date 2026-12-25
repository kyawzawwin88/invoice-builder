import { render, screen, within } from "@testing-library/react";
import type { PaymentHistory } from "./detail";
import { PaymentHistorySection } from "./payment-history";

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const none: PaymentHistory = { payments: [], totalPaid: 0, remaining: 10000, markedPaid: false };

const show = (history: Partial<PaymentHistory>, currency = "USD") =>
  render(<PaymentHistorySection history={{ ...none, ...history }} currency={currency} reversePayment={vi.fn()} />);

const value = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
const amounts = () => ["Total paid", "Remaining balance"].map(value);
const rows = () =>
  within(screen.getByRole("table", { name: "Payments" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.children].slice(0, 3).map((cell) => cell.textContent));

describe("payment history section", () => {
  it("lists every payment with its reference, date and amount, in the order given", () => {
    const payments = [
      { amount: 2500, date: day("2026-03-12"), reference: "TX-2" },
      { amount: 4000, date: day("2026-03-10"), reference: "TX-1" },
    ];
    show({ payments, totalPaid: 6500, remaining: 3500 });
    expect(screen.getByRole("region", { name: "Payments" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Reference", "Date", "Amount", "Reversal"]);
    expect(rows()).toEqual([
      ["TX-2", "Mar 12, 2026", "$25.00"],
      ["TX-1", "Mar 10, 2026", "$40.00"],
    ]);
    expect(amounts()).toEqual(["$65.00", "$35.00"]);
  });

  it("says that no payments are recorded, with zero paid and the full total remaining", () => {
    show({});
    expect(screen.getByText("No payments are recorded.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(amounts()).toEqual(["$0.00", "$100.00"]);
  });

  it("says that the invoice was marked as paid without recorded payments", () => {
    show({ totalPaid: 10000, remaining: 0, markedPaid: true });
    expect(screen.getByText("This invoice was marked as paid without recorded payments.")).toBeTruthy();
    expect(amounts()).toEqual(["$100.00", "$0.00"]);
  });

  it("shows a zero-decimal currency without decimal places", () => {
    const payments = [{ amount: 1000, date: day("2026-03-10"), reference: "TX-1" }];
    show({ payments, totalPaid: 1000, remaining: 2242 }, "JPY");
    expect(rows()).toEqual([["TX-1", "Mar 10, 2026", "¥1,000"]]);
    expect(amounts()).toEqual(["¥1,000", "¥2,242"]);
  });
});
