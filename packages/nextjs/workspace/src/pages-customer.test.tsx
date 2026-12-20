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

  it("renders the edit form with the saved customer", async () => {
    mocks.getDetail.mockResolvedValue({
      values: { name: "Acme" },
      archived: false,
      taxIdCheck: { status: "not_checked", checkedAt: null },
    });
    mocks.getNotesAndTags.mockResolvedValue({ notes: [], tags: [] });
    mocks.listSummaries.mockResolvedValue([]);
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
