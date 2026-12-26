import { render, screen, within } from "@testing-library/react";
import type { InvoiceDetailData } from "./detail";
import { InvoiceDetail } from "./invoice-detail-view";

const invoice: InvoiceDetailData = {
  id: "a1",
  draft: true,
  status: "draft",
  customerId: "c1",
  currency: "USD",
  paymentTerms: 14,
  billingAddress: "1 Main St",
  taxRate: 8,
  voidable: false,
  createdAt: new Date("2026-03-01T00:00:00Z"),
  lineItems: [],
  totals: { subtotal: 10000, tax: 800, total: 10800 },
  settlement: { currency: "SGD", rate: "1.34", rateDate: "2026-03-10" },
};
const totals = { subtotal: "13400", tax: "1072", total: "14472" };

const show = (shown: InvoiceDetailData, language: "en" | "my" = "en") =>
  render(<InvoiceDetail locale={{ language, term: "customer" }} reversePayment={vi.fn()} invoice={shown} customerName="Acme" />);

const amounts = (name: string) =>
  [...screen.getByLabelText(name).querySelectorAll("dd")].map((cell) => cell.textContent!.replace(/\s/g, " "));

describe("converted totals", () => {
  it("are shown beside the originals under their own name", () => {
    show({ ...invoice, settlement: { ...invoice.settlement!, totals } });
    expect(amounts("Invoice totals")).toEqual(["$100.00", "$8.00", "$108.00"]);
    expect(amounts("Converted totals in SGD")).toEqual(["SGD 134.00", "SGD 10.72", "SGD 144.72"]);
    const converted = screen.getByLabelText("Converted totals in SGD");
    expect(within(converted).getByText("Total")).toBeTruthy();
  });

  it("are named in Burmese", () => {
    show({ ...invoice, settlement: { ...invoice.settlement!, totals } }, "my");
    expect(screen.getByLabelText("SGD သို့ ပြောင်းထားသော စုစုပေါင်းများ")).toBeTruthy();
  });

  it("are absent when none were frozen", () => {
    show(invoice);
    expect(screen.queryByLabelText("Converted totals in SGD")).toBeNull();
    expect(document.querySelector(".ib-invoice-totals-pair")).toBeNull();
  });
});
