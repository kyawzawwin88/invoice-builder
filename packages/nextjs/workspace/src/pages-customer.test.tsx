import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");
const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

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

  it("shows the empty state when the user has no customers", async () => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
    render((await pages.CustomersPage({ searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByRole("link", { name: "Add your first customer" })).toBeTruthy();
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

  it("shows the customer's statement panel, scoped to the signed-in user, with its bound actions", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.statementPanel.mockResolvedValue({ statement: { status: "generated" }, recipient: "ap@acme.test" });
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.statementPanel).toHaveBeenCalledWith("u1", "abc");
    expect(
      screen.getByText("statement generated to ap@acme.test generate:ABC retry:ABC email:ABC /customers/ABC/statement/pdf"),
    ).toBeTruthy();
  });

  it("shows the client portal panel with the customer's own links and bound actions", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.portalLinks.mockResolvedValue([{ id: "l1" }, { id: "l2" }]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(mocks.portalLinks).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText("portal links 2 portal-send:abc portal-revoke:abc")).toBeTruthy();
  });

  it("shows the client portal panel without links when the portal does not know the customer", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.portalLinks.mockResolvedValue(null);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "ABC" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getByText(/^portal links 0 /)).toBeTruthy();
  });

  it("lists the customer's contacts and flags a refused contact removal", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.getContacts.mockResolvedValue({
      name: "Acme",
      billingEmail: "ap@acme.test",
      contacts: [{ id: "c1", name: "Ann", email: "ann@acme.test", role: "AP", recipient: "to" }],
    });
    render(
      (await pages.CustomerDetailPage({
        params: Promise.resolve({ id: "abc" }),
        searchParams: Promise.resolve({ contacts: "refused" }),
      })) as ReactNode,
    );
    expect(mocks.getContacts).toHaveBeenCalledWith("u1", "abc");
    expect(screen.getByText(/AP · ann@acme.test · To/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/at least one contact as To/);
  });

  it("shows notes and tags with tag suggestions from the owner's customers, and flags conflicts", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    mocks.getNotesAndTags.mockResolvedValue({
      notes: [{ id: "n1", text: "Net 45", createdAt: new Date("2026-03-01T00:00:00Z"), updatedAt: new Date("2026-03-01T00:00:00Z") }],
      tags: ["VIP"],
    });
    mocks.listSummaries.mockResolvedValue([{ id: "9", name: "Other", billingEmail: "o@x.test", currency: "USD", tags: ["Late", "vip"] }]);
    const { container } = render(
      (await pages.CustomerDetailPage({
        params: Promise.resolve({ id: "abc" }),
        searchParams: Promise.resolve({ notes: "conflict", tags: "conflict" }),
      })) as ReactNode,
    );
    expect(mocks.getNotesAndTags).toHaveBeenCalledWith("u1", "abc");
    expect(mocks.listSummaries).toHaveBeenCalledWith("u1");
    expect(screen.getAllByText("Net 45").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "VIP" })).toBeTruthy();
    expect(Array.from(container.querySelectorAll("#new-tag-tag-list option")).map((o) => o.getAttribute("value"))).toEqual(["Late"]);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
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
      { id: "i1", status: "draft", createdAt: new Date("2026-03-01T00:00:00Z"), amount: 0 },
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

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });

  it("renders the create form for a signed-in user", async () => {
    render((await pages.NewCustomerPage()) as ReactNode);
    expect(screen.getByRole("heading").textContent).toBe("New customer");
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
