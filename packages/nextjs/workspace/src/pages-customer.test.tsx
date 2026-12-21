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

  it("opens the edit drawer of the customer page from the old edit address", async () => {
    await expect(pages.EditCustomerPage({ params: Promise.resolve({ id: "abc" }) })).rejects.toThrow(
      "REDIRECT:/customers/abc?edit=1",
    );
  });

  it("does not render without a session", async () => {
    mocks.requireSession.mockRejectedValue(new Error("REDIRECT:/login"));
    await expect(pages.NewCustomerPage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.ImportCustomersPage()).rejects.toThrow("REDIRECT:/login");
    await expect(pages.SyncCustomersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.syncOverview).not.toHaveBeenCalled();
    await expect(pages.CustomersPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/login");
    expect(mocks.listSummaries).not.toHaveBeenCalled();
    await expect(
      pages.CustomerDetailPage({ params: Promise.resolve({ id: "abc" }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("REDIRECT:/login");
    expect(mocks.get).not.toHaveBeenCalled();
    expect(mocks.getDetail).not.toHaveBeenCalled();
  });
});
