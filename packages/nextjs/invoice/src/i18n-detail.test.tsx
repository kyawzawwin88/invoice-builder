import { act, fireEvent, screen } from "@testing-library/react";
import { DeleteInvoice } from "./delete-invoice";
import type { InvoiceDetailData } from "./detail";
import { englishLeft, renderIn, worded } from "./i18n-test-support";
import { InvoiceDetail } from "./invoice-detail-view";
import { IssueInvoice } from "./issue-invoice";
import { InvoicePdf } from "./pdf-panel";
import { RecordPayment } from "./record-payment-form";
import { VoidInvoice } from "./void-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const day = new Date("2026-03-01T00:00:00Z");
const payment = { amount: 500, date: day, reference: "TX-1" };
const invoice: InvoiceDetailData = {
  id: "a1",
  draft: true,
  status: "overdue",
  paymentStatus: "partially-paid",
  customerId: "c1",
  number: "INV-7",
  currency: "USD",
  settlement: { currency: "SGD", rate: "1.3", rateDate: "2026-03-01" },
  paymentTerms: 14,
  billingAddress: "၁",
  taxRate: 8,
  voidable: false,
  voided: { reason: "၂", by: "၃", at: day },
  createdAt: day,
  paymentHistory: { payments: [payment, { ...payment, amount: -500, at: day, reason: "၄" }], totalPaid: 0, remaining: 100, markedPaid: false },
  lineItems: [{ description: "၅", quantity: 1, unitPrice: 1 }],
  totals: { subtotal: 100, tax: 0, total: 100 },
};
const issues = { errors: { customerId: "chooseCustomer" }, lineItemErrors: { 0: { quantity: "quantity" } } } as const;
const my = { language: "my", term: "client" } as const;
const data = ["TX-1", "$"];

const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

describe("InvoiceDetail in another locale", () => {
  it("shows every section, payment and blocking error in Burmese", () => {
    renderIn("my", <InvoiceDetail invoice={invoice} customerName="၆" issues={issues} reversePayment={vi.fn()} locale={my} />);
    expect(englishLeft(data)).toEqual([]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ငွေတောင်းခံလွှာ INV-7");
  });

  it("shows an invoice without number, lines or payments in Burmese", () => {
    const bare = { ...invoice, number: undefined, lineItems: [], paymentHistory: { payments: [], totalPaid: 0, remaining: 0, markedPaid: true } };
    renderIn("my", <InvoiceDetail invoice={bare} customerName="၆" reversePayment={vi.fn()} locale={my} />);
    expect(englishLeft()).toEqual([]);
  });

  it("says Client", () => {
    renderIn("en", <InvoiceDetail invoice={invoice} customerName="Acme" issues={issues} reversePayment={vi.fn()} locale={{ language: "en", term: "client" }} />);
    expect(screen.getByText("Client", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText("Choose a client")).toBeTruthy();
    expect(screen.getByText(/^Line item 1: Enter a quantity/)).toBeTruthy();
  });
});

describe("invoice steps in Burmese", () => {
  it("shows a refused payment and its field errors", async () => {
    const action = async () => ({ errors: { amount: worded("invalidDate") } });
    renderIn("my", <RecordPayment action={action} balanceDue={100} currency="USD" />);
    await act(async () => void fireEvent.submit(document.querySelector("form")!));
    expect(englishLeft(["$"])).toEqual([]);
    expect(screen.getByRole("alert").textContent).toBe("မှန်ကန်သော ရက်စွဲကို ဖြည့်ပါ");
  });

  it("shows void, issue and delete with their questions", async () => {
    renderIn("my", <VoidInvoice action={vi.fn()} voidable />);
    renderIn("my", <IssueInvoice action={vi.fn()} ready />);
    renderIn("my", <DeleteInvoice action={vi.fn()} draft />);
    expect(englishLeft()).toEqual([]);
    await click("ငွေတောင်းခံလွှာ ထုတ်ရန်");
    expect(englishLeft()).toEqual([]);
  });

  it("shows a failed PDF with its stored reason translated, and a refused request", async () => {
    const action = async () => ({ error: worded("pdfVoid") });
    renderIn("my", <InvoicePdf view={{ status: "failed", message: "The PDF took too long." }} action={action} downloadHref="/d" />);
    await click("PDF ပြန်ထုတ်ရန်");
    expect(englishLeft()).toEqual([]);
    expect(screen.getByRole("alert").textContent).toContain("PDF မရှိပါ");
  });

  it("shows a ready and a pending PDF, and a failure without a reason", () => {
    for (const status of ["ready", "pending", "none", "failed"] as const) {
      renderIn("my", <InvoicePdf view={{ status }} action={vi.fn()} downloadHref="/d" />);
    }
    expect(englishLeft()).toEqual([]);
  });
});
