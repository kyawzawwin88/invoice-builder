import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

vi.mock("./send-invoice-email", () => ({
  SendInvoiceEmail: (props: { action: unknown; contacts: unknown[]; billingEmail: string; invoiceNumber: string; attachment: string }) => (
    <p>
      send {String(props.action)} {props.contacts.length} {props.billingEmail} {props.invoiceNumber} {props.attachment}
    </p>
  ),
}));

const pages = createTestPages("freelancers");

const invoice = {
  id: "i1",
  draft: true,
  status: "draft",
  customerId: "c1",
  currency: "USD",
  paymentTerms: 30,
  billingAddress: "1 Main St",
  taxRate: null,
  createdAt: new Date("2026-03-04T00:00:00Z"),
  lineItems: [],
  totals: { subtotal: 0, tax: 0, total: 0 },
};

const page = (id = "i1") => pages.InvoiceDetailPage({ params: Promise.resolve({ id }) });
const show = async () => render((await page()) as ReactNode);

describe("workspace invoice detail page", () => {
  it("shows the user's invoice with the customer's name", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(mocks.getInvoiceDetail).toHaveBeenCalledTimes(1);
    expect(mocks.getInvoiceDetail).toHaveBeenCalledWith("u1", "i1");
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "c1");
    expect(screen.getByText("Acme")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Edit invoice" }).getAttribute("href")).toBe("/invoices/i1/edit");
  });

  it("shows the name an issued invoice was issued with", async () => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, customerName: "Acme as issued" });
    await show();
    expect(screen.getByText("Acme as issued")).toBeTruthy();
    expect(screen.queryByText("Acme")).toBeNull();
  });

  it("lists what still blocks issuing the draft", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    const errors = { sellerName: "Seller name is required" };
    mocks.issuanceCheck.mockResolvedValue({ ok: false, reason: "incomplete", errors, lineItemErrors: {} });
    await show();
    expect(mocks.issuanceCheck).toHaveBeenCalledWith("u1", "i1");
    const blockers = screen.getByRole("region", { name: "Before you can issue" });
    expect(within(blockers).getByRole("listitem").textContent).toBe("Seller name is required");
    expect(screen.queryByRole("button", { name: "Issue invoice" })).toBeNull();
  });

  it("offers voiding only when the invoice allows it", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(screen.queryByRole("button", { name: "Void invoice" })).toBeNull();
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "issued", voidable: true });
    await show();
    expect(screen.getByRole("button", { name: "Void invoice" })).toBeTruthy();
  });

  it.each([
    ["u1", "ada@example.com"],
    ["u9", "u9"],
  ])("names the actor %s as %s", async (by, shown) => {
    const voided = { reason: "Mistake", by, at: new Date("2026-03-12T00:00:00Z") };
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "void", voided });
    await show();
    expect(screen.getByText("Voided by").nextElementSibling?.textContent).toBe(shown);
  });

});

describe("workspace invoice detail page history and access", () => {
  it("lists recorded payments with Reverse", async () => {
    const paid = { amount: 4000, date: new Date("2026-03-10T00:00:00Z"), reference: "TX-1" };
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "issued", paymentHistory: { payments: [paid], totalPaid: 4000, remaining: 6000, markedPaid: false } });
    await show();
    expect(screen.getByRole("button", { name: "Reverse payment TX-1" })).toBeTruthy();
  });

  it("names a missing customer as unknown and offers no email", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    mocks.getContacts.mockResolvedValue(null);
    mocks.invoicePdfView.mockResolvedValue({ status: "ready" });
    await show();
    expect(screen.getByText("Unknown customer")).toBeTruthy();
    expect(screen.queryByText(/^send /)).toBeNull();
  });

  it("is not found for an unknown, malformed or other owner's id", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(null);
    await expect(page("not-an-id")).rejects.toThrow("NOT_FOUND");
    expect(mocks.getContacts).not.toHaveBeenCalled();
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(page()).rejects.toThrow("REDIRECT:/login");
    expect(mocks.getInvoiceDetail).not.toHaveBeenCalled();
  });
});

describe("workspace invoice detail page draft controls", () => {
  it("offers to edit and delete a draft", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(screen.getByRole("link", { name: "Edit invoice" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete invoice" })).toBeTruthy();
  });

  it("offers neither on an invoice that is no longer a draft", async () => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "issued", paymentStatus: "unpaid" });
    mocks.issuanceCheck.mockResolvedValue({ ok: false, reason: "not-draft" });
    await show();
    expect(screen.queryByRole("link", { name: "Edit invoice" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete invoice" })).toBeNull();
  });
});

describe("workspace invoice detail page issue step", () => {
  it("offers to issue a ready draft", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(screen.getByRole("button", { name: "Issue invoice" })).toBeTruthy();
  });

  it("shows an issued invoice's number and due date and offers no issue action", async () => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, number: "INV-0001", dueDate: new Date("2026-04-03T00:00:00Z") });
    mocks.issuanceCheck.mockResolvedValue({ ok: false, reason: "not-draft" });
    await show();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Invoice INV-0001");
    expect(screen.getByText("Due").nextElementSibling?.textContent).toContain("2026");
    expect(screen.queryByRole("button", { name: "Issue invoice" })).toBeNull();
  });
});

describe("workspace invoice detail page payment step", () => {
  it("offers to record a payment, with the balance, on an invoice that takes one", async () => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "issued", paymentStatus: "unpaid", balanceDue: 1250 });
    mocks.issuanceCheck.mockResolvedValue({ ok: false, reason: "not-draft" });
    await show();
    expect(screen.getByRole("button", { name: "Record payment" })).toBeTruthy();
    expect(screen.getByText("Remaining balance: $12.50")).toBeTruthy();
  });

  it("offers none without a balance due", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(screen.queryByRole("button", { name: "Record payment" })).toBeNull();
  });
});

describe("workspace invoice detail page PDF", () => {
  it("offers the download of the signed-in user's ready PDF", async () => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: false, status: "issued", number: "INV-1" });
    mocks.invoicePdfView.mockResolvedValue({ status: "ready" });
    await show();
    expect(mocks.invoicePdfView).toHaveBeenCalledWith("u1", "i1");
    expect(screen.getByRole("link", { name: "Download PDF" }).getAttribute("href")).toBe("/invoices/i1/pdf");
  });

  it("shows nothing about a PDF on an invoice that cannot have one", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(invoice);
    await show();
    expect(screen.queryByRole("heading", { name: "PDF" })).toBeNull();
  });
});

describe("workspace invoice detail page email step", () => {
  const issued = { ...invoice, draft: false, status: "issued", number: "INV/1" };
  const heading = () => screen.queryByRole("heading", { name: "Email invoice" });

  it("offers to send an issued invoice whose PDF is ready, under its download filename", async () => {
    mocks.getInvoiceDetail.mockResolvedValue(issued);
    mocks.invoicePdfView.mockResolvedValue({ status: "ready" });
    await show();
    expect(screen.getByText("send send:i1 0 ap@acme.test INV/1 invoice-INV_1.pdf")).toBeTruthy();
  });

  it.each(["none", "pending", "failed"])("explains that the PDF comes first while it is %s", async (status) => {
    mocks.getInvoiceDetail.mockResolvedValue(issued);
    mocks.invoicePdfView.mockResolvedValue({ status });
    await show();
    expect(heading()).toBeTruthy();
    expect(screen.getByText(/Generate the PDF first/)).toBeTruthy();
    expect(screen.queryByText(/^send /)).toBeNull();
  });

  it.each(["draft", "void"])("offers no send step on a %s invoice", async (status) => {
    mocks.getInvoiceDetail.mockResolvedValue({ ...invoice, draft: status === "draft", status });
    await show();
    expect(heading()).toBeNull();
    expect(screen.queryByText(/^send /)).toBeNull();
  });
});
