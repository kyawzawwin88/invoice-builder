import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");
const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

describe("workspace customer detail states", () => {
  it("shows the app's recurring invoice section in the Recurring Invoice tab", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    const appPages = createTestPages("freelancers", undefined, undefined, (id) => <p>recurring of {id}</p>);
    render((await appPages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByText("recurring of abc", { exact: false })).toBeTruthy();
    expect(screen.queryByText("No recurring invoices for this customer yet.")).toBeNull();
  });

  it("responds 404 when the customer has no notes record", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.getNotesAndTags.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
  });

  it("responds 404 when the customer has no contacts record", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.getContacts.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
  });

  it("offers delete only for a customer with no invoices", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("button", { name: "Delete customer" })).toBeTruthy();
  });

  it("shows an archived customer with its invoices and the refused-delete notice", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: true, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), currency: "USD", total: 0, balance: 0 },
    ]);
    render(
      (await pages.CustomerDetailPage({
        params: Promise.resolve({ id: "abc" }),
        searchParams: Promise.resolve({ delete: "refused" }),
      })) as ReactNode,
    );
    expect(screen.getByText("Status: Archived")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unarchive customer" })).toBeTruthy();
    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
