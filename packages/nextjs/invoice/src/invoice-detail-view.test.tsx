import { render, screen, within } from "@testing-library/react";
import type { InvoiceDetailData } from "./detail";
import { InvoiceDetail } from "./invoice-detail-view";

const day = (value: string) => new Date(`${value}T00:00:00Z`);

const full: InvoiceDetailData = {
  id: "a1",
  draft: true,
  status: "draft",
  customerId: "c1",
  number: "INV-7",
  currency: "USD",
  paymentTerms: 14,
  billingAddress: "1 Main St\nSpringfield",
  taxRate: 8,
  voidable: false,
  createdAt: day("2026-03-01"),
  issuedAt: day("2026-03-02"),
  dueDate: day("2026-03-16"),
  paidAt: day("2026-03-10"),
  lineItems: [{ description: "Design", quantity: 2.5, unitPrice: 40 }],
  totals: { subtotal: 10000, tax: 800, total: 10800 },
};

const show = (invoice: InvoiceDetailData, children?: React.ReactNode) =>
  render(
    <InvoiceDetail locale={{ language: "en", term: "customer" }} reversePayment={vi.fn()} invoice={invoice} customerName="Acme">
      {children}
    </InvoiceDetail>,
  );

const badges = () => [...document.querySelectorAll(".ib-badge")].map((badge) => badge.textContent);

/** The value shown beside a label in the billing details, dates or totals. */
const value = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

describe("InvoiceDetail", () => {
  it("shows the billing details and every date", () => {
    show(full);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Invoice INV-7");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Billing details",
      "Dates",
      "Line items",
    ]);
    const labels = ["Invoice number", "Customer", "Billing address", "Currency", "Payment terms", "Tax rate"];
    expect(labels.map(value)).toEqual(["INV-7", "Acme", "1 Main St\nSpringfield", "USD", "14 days", "8%"]);
    expect(["Created", "Issued", "Due", "Paid"].map(value)).toEqual([
      "Mar 1, 2026",
      "Mar 2, 2026",
      "Mar 16, 2026",
      "Mar 10, 2026",
    ]);
  });

  it("shows the line items in an accessible table with their amounts and the totals", () => {
    show(full);
    const table = screen.getByRole("table", { name: "Line items" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Description",
      "Qty",
      "Unit price",
      "Amount",
    ]);
    expect(within(table).getByRole("rowheader").textContent).toBe("Design");
    expect(within(table).getAllByRole("cell").map((c) => c.textContent)).toEqual(["2.5", "$40.00", "$100.00"]);
    expect(["Subtotal", "Tax", "Total"].map(value)).toEqual(["$100.00", "$8.00", "$108.00"]);
  });

  it("offers the edit page and the actions it is given, and no editable fields", () => {
    show(full, <p>composed actions</p>);
    expect(screen.getByRole("link", { name: "Edit invoice" }).getAttribute("href")).toBe("/invoices/a1/edit");
    expect(screen.getByText("composed actions")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

});

describe("InvoiceDetail payments", () => {
  const paymentHistory = { payments: [], totalPaid: 0, remaining: 10800, markedPaid: false };

  it("shows the Payments section after the line items and before the composed actions", () => {
    show({ ...full, draft: false, status: "issued", paymentHistory }, <p>composed actions</p>);
    const section = screen.getByRole("region", { name: "Payments" });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(screen.getByRole("table", { name: "Line items" }).compareDocumentPosition(section) & follows).toBeTruthy();
    expect(section.compareDocumentPosition(screen.getByText("composed actions")) & follows).toBeTruthy();
    expect(value("Remaining balance")).toBe("$108.00");
  });

  it("has no Payments section without a history", () => {
    show(full);
    expect(screen.queryByRole("region", { name: "Payments" })).toBeNull();
  });
});

describe("InvoiceDetail status", () => {
  it("shows Draft for a draft", () => {
    show(full);
    expect(badges()).toEqual(["Draft"]);
  });

  it("shows the payment status and the due-date flag of an issued invoice", () => {
    show({ ...full, draft: false, status: "overdue", paymentStatus: "partially-paid" });
    expect(badges()).toEqual(["Partially paid", "Overdue"]);
  });
});

describe("InvoiceDetail with absent or zero-decimal values", () => {
  it("renders an invoice without number, tax rate, dates or line items", () => {
    const absent = { number: undefined, issuedAt: undefined, dueDate: undefined, paidAt: undefined };
    show({ ...full, ...absent, taxRate: null, lineItems: [], totals: { subtotal: 0, tax: 0, total: 0 } });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Invoice");
    expect(screen.queryByText("Invoice number")).toBeNull();
    expect(["Tax rate", "Issued", "Due", "Paid"].map(value)).toEqual(["–", "–", "–", "–"]);
    expect(screen.getByText("This invoice has no line items.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(value("Total")).toBe("$0.00");
  });

  it("formats a zero-decimal currency without rounding a typed fraction of a unit price", () => {
    show({
      ...full,
      currency: "JPY",
      lineItems: [
        { description: "Hours", quantity: 2, unitPrice: 1500 },
        { description: "Units", quantity: 3, unitPrice: 0.5 },
      ],
      totals: { subtotal: 3002, tax: 240, total: 3242 },
    });
    const cells = screen.getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual(["2", "¥1,500", "¥3,000", "3", "¥0.5", "¥2"]);
    expect(value("Total")).toBe("¥3,242");
  });
});

describe("InvoiceDetail issuance", () => {
  it("shows the seller in the billing details", () => {
    show({ ...full, sellerName: "Ada Studio", sellerBillingAddress: "9 Quay" });
    expect(["Seller name", "Seller billing address"].map(value)).toEqual(["Ada Studio", "9 Quay"]);
    expect(screen.queryByText("Before you can issue")).toBeNull();
  });

  it("lists every outstanding error beside the edit action", () => {
    const issues = {
      errors: { sellerName: "sellerNameRequired" },
      lineItemErrors: { 1: { quantity: "quantity" } },
    } as const;
    render(<InvoiceDetail locale={{ language: "en", term: "customer" }} reversePayment={vi.fn()} invoice={full} customerName="Acme" issues={issues} />);
    const list = screen.getByRole("region", { name: "Before you can issue" });
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Seller name is required",
      "Line item 2: Enter a quantity greater than 0 with at most 2 decimals",
    ]);
    expect(value("Seller name")).toBe("–");
  });

  it("offers no edit link on an invoice that is not a draft", () => {
    show({ ...full, draft: false });
    expect(screen.queryByRole("link", { name: "Edit invoice" })).toBeNull();
  });
});

describe("a void invoice", () => {
  const voided = { reason: "Sent by mistake", by: "u1", at: day("2026-03-12") };
  const invoice: InvoiceDetailData = { ...full, draft: false, status: "void", voided };

  it("shows a Void badge with the reason, actor and date", () => {
    render(<InvoiceDetail locale={{ language: "en", term: "customer" }} reversePayment={vi.fn()} invoice={invoice} customerName="Acme" voidedByName="ada@example.com" />);
    expect(badges()).toEqual(["Void"]);
    expect(["Reason", "Voided by", "Voided on"].map(value)).toEqual(["Sent by mistake", "ada@example.com", "Mar 12, 2026"]);
  });

  it("shows the stored id without a name for the actor", () => {
    show(invoice);
    expect(value("Voided by")).toBe("u1");
  });
});

describe("settlement rows", () => {
  it("shows the settlement currency, the rate in words and the rate date", () => {
    show({ ...full, currency: "USD", settlement: { currency: "SGD", rate: "1.34567891", rateDate: "2026-03-10" } });
    expect(value("Settlement currency")).toBe("SGD");
    expect(value("Exchange rate")).toBe("1 USD = 1.34567891 SGD");
    expect(value("Rate date")).toBe("Mar 10, 2026");
  });

  it("has none without a settlement", () => {
    show(full);
    for (const label of ["Settlement currency", "Exchange rate", "Rate date"]) {
      expect(screen.queryByText(label, { selector: "dt" })).toBeNull();
    }
  });
});
