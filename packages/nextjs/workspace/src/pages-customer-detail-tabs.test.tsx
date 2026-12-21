import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");
const acme = { name: "Acme", defaultCurrency: "USD", defaultPaymentTerms: "30" };

describe("workspace customer detail tabs", () => {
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
    expect(screen.getByRole("button", { name: "VIP", hidden: true })).toBeTruthy();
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
    [{ tab: "notes", note: "n1" }, "Notes"],
    [{ tab: "contacts", notes: "conflict" }, "Notes"],
    [{ tab: "unknown" }, "Details"],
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
});
