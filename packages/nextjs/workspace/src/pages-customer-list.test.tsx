import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("workspace customer list page", () => {
  it("lists only the signed-in user's customers, searched and sorted from the URL", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR" },
      { id: "3", name: "Acre", billingEmail: "c@acre.test", currency: "GBP" },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map([["1", new Date("2026-03-01T00:00:00Z")]]));
    render(
      (await pages.CustomersPage({
        searchParams: Promise.resolve({ q: "AC", sort: "lastInvoice", dir: "desc" }),
      })) as ReactNode,
    );
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    expect(mocks.lastInvoiceDates).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { name: "Customers" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe("/customers/new");
    const names = screen.getAllByRole("rowheader").map((cell) => cell.textContent);
    expect(names).toEqual(["Acme", "Acre"]);
    expect(screen.getByRole("button", { name: "Export customers to CSV" })).toBeTruthy();
    expect(screen.getByText("Mar 1, 2026")).toBeTruthy();
    expect(screen.getByText("No invoices")).toBeTruthy();
  });

  it("flags late payers on the list from one owner-scoped lookup", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR" },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    mocks.latePayerIds.mockResolvedValue(new Set(["2"]));
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.latePayerIds).toHaveBeenCalledTimes(1);
    expect(mocks.latePayerIds).toHaveBeenCalledWith("u1");
    expect(screen.getAllByText("Late payer")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Late payers (1)" })).toBeTruthy();
  });

  it("shows only late payers when the URL asks for them", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR" },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    mocks.latePayerIds.mockResolvedValue(new Set(["2"]));
    render((await pages.CustomersPage({ searchParams: Promise.resolve({ late: "1" }) })) as ReactNode);
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Beta" })).toBeTruthy();
  });
});

describe("workspace customer list page empty and filtered", () => {
  it("shows the empty state when the user has no customers", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Add your first customer" })).toBeTruthy();
  });

  it("filters the list by tag from the URL", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD", tags: ["VIP"] },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR", tags: ["Late"] },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({ tag: "vip" }) })) as ReactNode);
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Acme" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Beta" })).toBeNull();
  });
});

describe("workspace customer list page toggles and links", () => {
  it("passes the archived toggle through to the list", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "2", name: "Old", billingEmail: "o@old.test", currency: "USD", archived: true },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    const { unmount } = render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Acme" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Beta" })).toBeNull();
    expect(screen.getByRole("link", { name: "Show archived" })).toBeTruthy();
    unmount();
    render((await pages.CustomersPage({ searchParams: Promise.resolve({ archived: "1" }) })) as ReactNode);
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent.replace("Archived", ""))).toEqual(["Acme", "Old"]);
    expect(screen.getByText("Archived")).toBeTruthy();
  });

  it("links the customer list to the CSV import", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Import customers from CSV" }).getAttribute("href")).toBe(
      "/customers/import",
    );
  });

  it("does not offer the external sync from the customer list", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.queryByRole("link", { name: /Sync with/ })).toBeNull();
  });
});

describe("workspace customer list outstanding amounts", () => {
  it("shows and sorts each customer's outstanding amounts from one owner-scoped lookup", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "A1", name: "Acme", billingEmail: "a@acme.test", currency: "USD" },
      { id: "B2", name: "Beta", billingEmail: "b@beta.test", currency: "USD" },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    const owed = (currency: string, balance: number) => ({ id: currency, status: "issued", createdAt: new Date(), currency, total: balance, balance });
    mocks.openRowsByCustomer.mockResolvedValue(new Map([["b2", [owed("JPY", 5000), owed("USD", 6000)]]]));
    render((await pages.CustomersPage({ searchParams: Promise.resolve({ sort: "outstanding", dir: "desc" }) })) as ReactNode);
    expect(mocks.openRowsByCustomer).toHaveBeenCalledTimes(1);
    expect(mocks.openRowsByCustomer).toHaveBeenCalledWith("u1");
    expect(screen.getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(["Beta", "Acme"]);
    expect(screen.getByText(/^USD\s60\.00$/)).toBeTruthy();
    expect(screen.getByText(/^JPY\s5,000$/)).toBeTruthy();
    expect(screen.getByText(/^USD\s0\.00$/)).toBeTruthy();
  });
});
