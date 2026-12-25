import { screen } from "@testing-library/react";
import { CustomerInvoices } from "./customer-invoices-view";
import { englishLeft, renderIn } from "./i18n-test-support";
import { InvoiceList, type InvoiceListItem } from "./invoice-list-view";
import { CustomerPaymentInsights } from "./payment-insights-view";
import type { InvoiceRow } from "./status";

const day = new Date("2026-03-01T00:00:00Z");
const item: InvoiceListItem = {
  id: "a",
  customerId: "c1",
  customerName: "Acme",
  number: "INV-1",
  date: day,
  currency: "USD",
  status: "overdue",
  paymentStatus: "unpaid",
  totals: { subtotal: 100, tax: 0, total: 100 },
};
const row: InvoiceRow = {
  id: "a",
  status: "overdue",
  paymentStatus: "unpaid",
  createdAt: day,
  issuedAt: day,
  daysOverdue: 2,
  currency: "USD",
  total: 100,
  balance: 100,
};

const my = { language: "my", term: "client" } as const;
const en = { language: "en", term: "client" } as const;

describe("InvoiceList in another locale", () => {
  it("shows the rows and filters in Burmese", () => {
    renderIn("my", <InvoiceList rows={[item]} total={2} query={{ q: "Ac", status: "overdue" }} locale={my} />);
    expect(englishLeft(["Acme", "Ac"])).toEqual([]);
    expect(screen.getByRole("columnheader", { name: "ကလိုင်းယင့်" })).toBeTruthy();
  });

  it("shows both empty states in Burmese", () => {
    renderIn("my", <InvoiceList rows={[]} total={0} query={{ q: "" }} locale={my} />);
    renderIn("my", <InvoiceList rows={[]} total={1} query={{ q: "zz" }} locale={my} />);
    expect(englishLeft(["zz"])).toEqual([]);
  });

  it("says client", () => {
    renderIn("en", <InvoiceList rows={[]} total={0} query={{ q: "" }} locale={en} />);
    expect(screen.getByText("Create an invoice to bill one of your clients.")).toBeTruthy();
  });
});

describe("customer views in another locale", () => {
  it("shows a billed party's invoices in Burmese", () => {
    renderIn("my", <CustomerInvoices invoices={[row]} currency="USD" lastStatementAt={day} newInvoiceHref="/new" locale={my} />);
    renderIn("my", <CustomerInvoices invoices={[]} currency="USD" lastStatementAt={null} newInvoiceHref="/new" locale={my} />);
    expect(englishLeft()).toEqual([]);
    expect(screen.getAllByText("2 ရက် ကျော်လွန်")).toHaveLength(1);
  });

  it("shows payment behaviour in Burmese, with and without enough history", () => {
    const enough = { enough: true as const, paidCount: 3, averageDaysToPay: 3, onTimeRate: 1, lateCount: 0, lastPaidAt: day, latePayer: true };
    renderIn("my", <CustomerPaymentInsights insights={enough} locale={my} />);
    renderIn("my", <CustomerPaymentInsights insights={{ enough: false, paidCount: 1, latePayer: false }} locale={my} />);
    expect(englishLeft()).toEqual([]);
  });

  it("says client", () => {
    renderIn("en", <CustomerInvoices invoices={[]} currency="USD" lastStatementAt={null} locale={en} />);
    renderIn("en", <CustomerPaymentInsights insights={{ enough: false, paidCount: 1, latePayer: false }} locale={en} />);
    expect(screen.getByText(/create for this client/)).toBeTruthy();
    expect(screen.getByText(/how fast this client pays/)).toBeTruthy();
  });
});
