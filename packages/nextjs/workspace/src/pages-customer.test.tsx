import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("workspace customer pages", () => {
  it("links to the new-customer page from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe(
      "/customers/new",
    );
  });

  it("links to the customer list from the dashboard", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "Customers" }).getAttribute("href")).toBe("/customers");
  });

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
    expect(screen.getByRole("link", { name: "Export customers to CSV" }).getAttribute("href")).toBe(
      "/customers/export?q=AC&sort=lastInvoice&dir=desc",
    );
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
  });

  it("shows the empty state when the user has no customers", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Add your first customer" })).toBeTruthy();
  });

  it("filters the list by tag from the URL and offers the workspace's tags", async () => {
    mocks.listSummaries.mockResolvedValue([
      { id: "1", name: "Acme", billingEmail: "a@acme.test", currency: "USD", tags: ["VIP"] },
      { id: "2", name: "Beta", billingEmail: "b@beta.test", currency: "EUR", tags: ["Late"] },
    ]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    const { container } = render(
      (await pages.CustomersPage({ searchParams: Promise.resolve({ tag: "vip" }) })) as ReactNode,
    );
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Acme" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Beta" })).toBeNull();
    expect(Array.from(container.querySelectorAll("#tag-options option")).map((o) => o.getAttribute("value"))).toEqual(["Late", "VIP"]);
  });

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

  it("renders the create form for a signed-in user", async () => {
    render((await pages.NewCustomerPage()) as ReactNode);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("New customer");
    expect(screen.getByText(/form .* Create customer/)).toBeTruthy();
  });

  it("links the customer list to the CSV import", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Import customers from CSV" }).getAttribute("href")).toBe(
      "/customers/import",
    );
  });

  it("renders the import upload for a signed-in user", async () => {
    render((await pages.ImportCustomersPage()) as ReactNode);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Import customers");
    expect(screen.getByLabelText("CSV file")).toBeTruthy();
  });

  it("links to the sync page from the customer list", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Sync with Xero, QuickBooks or HubSpot" }).getAttribute("href")).toBe(
      "/customers/sync",
    );
  });

  it("renders the sync page for the signed-in user's providers and the outcome in the URL", async () => {
    mocks.syncOverview.mockResolvedValue([
      { id: "xero", label: "Xero", fields: {}, configured: true, connected: false, mapping: {}, run: null },
    ]);
    render(
      (await pages.SyncCustomersPage({
        searchParams: Promise.resolve({ provider: "xero", notice: "disconnected", problem: ["x", "y"] }),
      })) as ReactNode,
    );
    expect(mocks.syncOverview).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sync customers");
    expect(screen.getByRole("button", { name: "Connect Xero" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Xero disconnected");
  });

  it("renders the edit form with the saved customer", async () => {
    mocks.getDetail.mockResolvedValue({
      values: { name: "Acme" },
      archived: false,
      taxIdCheck: { status: "not_checked", checkedAt: null },
    });
    render((await pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })) as ReactNode);
    expect(mocks.getDetail).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("form update:abc Acme Save customer")).toBeTruthy();
  });

  it("responds 404 when the customer is missing or not owned", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow("NOT_FOUND");
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.NewCustomerPage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.ImportCustomersPage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.SyncCustomersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.syncOverview).not.toHaveBeenCalled();
    await expect(pages.CustomersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
    await expect(pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/login",
    );
    await expect(
      pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("REDIRECT:/login");
    expect(mocks.get).not.toHaveBeenCalled();
    expect(mocks.getDetail).not.toHaveBeenCalled();
  });
});
