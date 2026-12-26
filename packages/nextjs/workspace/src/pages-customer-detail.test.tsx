import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");
const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

describe("workspace customer detail page", () => {
  it("shows payment behaviour and the late-payer flag on the customer page", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.paymentInsights.mockResolvedValue({
      enough: true,
      paidCount: 4,
      averageDaysToPay: 41,
      onTimeRate: 0.25,
      lateCount: 3,
      lastPaidAt: new Date("2026-03-05T00:00:00Z"),
      latePayer: true,
    });
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.paymentInsights).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("41 days")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByText("Late payer")).toBeTruthy();
  });

  it("shows not enough data on the customer page without enough paid invoices", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByText("0 of 3 paid invoices needed")).toBeTruthy();
    expect(screen.queryByText("On-time rate")).toBeNull();
  });

  it("shows the customer's details and invoices, scoped to the signed-in user", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), currency: "USD", total: 0, balance: 0 },
    ]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.getDetail).toHaveBeenCalledWith("u1", "ABC");
    expect(mocks.listForCustomer).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acme");
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText("Outstanding").nextElementSibling?.textContent).toBe("$0.00");
    expect(screen.getByRole("link", { name: "New invoice", hidden: true }).getAttribute("href")).toBe("/invoices/new?customer=abc");
    expect(screen.getByText("Status: Active")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete customer" })).toBeNull();
  });
});

describe("workspace customer detail page limits", () => {
  it("shows the last statement date, and offers no new invoice for an archived customer", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: true, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.statementPanel.mockResolvedValue({
      statement: null,
      recipient: null,
      lastSent: { at: new Date("2026-03-02T00:00:00Z"), to: "ap@acme.test" },
    });
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByText("Last statement").nextElementSibling?.textContent).toBe("Mar 2, 2026");
    expect(screen.queryByRole("link", { name: "Create invoice", hidden: true })).toBeNull();
  });

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });
});
