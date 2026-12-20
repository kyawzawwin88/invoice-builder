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
    expect(screen.getByRole("link", { name: "VIP", hidden: true })).toBeTruthy();
    expect(Array.from(container.querySelectorAll("#new-tag-tag-list option")).map((o) => o.getAttribute("value"))).toEqual(["Late"]);
    expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(2);
    expect(screen.getByRole("tab", { name: "Notes" }).getAttribute("aria-selected")).toBe("true");
  });

  it.each([
    [{}, "Details"],
    [{ limit: "reached" }, "Details"],
    [{ delete: "refused" }, "Details"],
    [{ contacts: "refused" }, "Contacts"],
    [{ tags: "conflict" }, "Tags"],
  ])("opens the %j alert on the %s tab", async (query, tab) => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve(query) })) as ReactNode);
    expect(screen.getByRole("tab", { name: tab }).getAttribute("aria-selected")).toBe("true");
  });

  it("groups the sections in tabs, with the empty recurring state and no records tab", async () => {
    mocks.getDetail.mockResolvedValue({ values: acme, archived: false, taxIdCheck: { status: "not_checked", checkedAt: null } });
    mocks.listForCustomer.mockResolvedValue([]);
    render((await pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })) as ReactNode);
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Details",
      "Contacts",
      "Invoices",
      "Recurring Invoice",
      "Notes",
      "Tags",
      "Payment behaviour",
      "Portal",
    ]);
    expect(screen.getByText("No recurring invoices for this customer yet.")).toBeTruthy();
  });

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

  it("responds 404 on the detail page without reading invoices", async () => {
    mocks.getDetail.mockResolvedValue(null);
    await expect(pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NOT_FOUND");
    expect(mocks.listForCustomer).not.toHaveBeenCalled();
  });
});
