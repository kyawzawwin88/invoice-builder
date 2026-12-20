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
    expect(screen.getByText(/Not enough data/)).toBeTruthy();
    expect(screen.queryByText("On-time rate")).toBeNull();
  });

  it("shows the customer's details and invoices, scoped to the signed-in user", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
    ]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.getDetail).toHaveBeenCalledWith("u1", "ABC");
    expect(mocks.listForCustomer).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Acme");
    expect(screen.getByRole("link", { name: "Edit" }).getAttribute("href")).toBe("/customers/ABC/edit");
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByText("Total outstanding").nextElementSibling?.textContent).toBe("$0.00");
    expect(screen.getByText("Status: Active")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete customer" })).toBeNull();
  });

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });
});
