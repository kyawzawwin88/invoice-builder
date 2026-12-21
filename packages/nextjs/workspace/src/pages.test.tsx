import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { createTestPages, mocks } from "./test-support";

const pages = createTestPages("freelancers");

describe("workspace dashboard", () => {
  beforeEach(() => {
    mocks.countCustomers.mockResolvedValue(3);
    mocks.countInvoices.mockResolvedValue(7);
  });

  it("shows the user's customer and invoice totals as cards that link to their areas", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "Customers 3" }).getAttribute("href")).toBe("/customers");
    expect(screen.getByRole("link", { name: "Invoices 7" }).getAttribute("href")).toBe("/invoices/new");
    expect(mocks.countCustomers).toHaveBeenCalledWith("u1");
    expect(mocks.countInvoices).toHaveBeenCalledWith("u1");
  });

  it("renders zero totals as 0 and keeps the quick actions reachable", async () => {
    mocks.countCustomers.mockResolvedValue(0);
    mocks.countInvoices.mockResolvedValue(0);
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("link", { name: "Customers 0" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Invoices 0" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "New customer" }).getAttribute("href")).toBe("/customers/new");
    expect(screen.getByRole("link", { name: "New invoice" }).getAttribute("href")).toBe("/invoices/new");
  });

  it("places New customer and New invoice as glass Buttons inside their own metric cards", async () => {
    const { container } = render((await pages.DashboardPage()) as ReactNode);
    const cards = container.querySelectorAll<HTMLElement>(".ib-metric-card");
    expect(cards).toHaveLength(2);
    const [customers, invoices] = Array.from(cards);

    const newCustomer = within(customers).getByRole("link", { name: "New customer" });
    expect(newCustomer.getAttribute("href")).toBe("/customers/new");
    expect(newCustomer.closest(".liqui-glass")).not.toBeNull();
    expect(within(customers).queryByRole("link", { name: "New invoice" })).toBeNull();

    const newInvoice = within(invoices).getByRole("link", { name: "New invoice" });
    expect(newInvoice.getAttribute("href")).toBe("/invoices/new");
    expect(newInvoice.closest(".liqui-glass")).not.toBeNull();
    expect(within(invoices).queryByRole("link", { name: "New customer" })).toBeNull();
  });

  it("has no standalone quick-action row and no nested interactive elements", async () => {
    const { container } = render((await pages.DashboardPage()) as ReactNode);
    expect(container.querySelector(".ib-quick-actions")).toBeNull();
    for (const control of container.querySelectorAll(".ib-metric-card a, .ib-metric-card button")) {
      expect(control.querySelector("a, button")).toBeNull();
    }
  });

  it("greets the signed-in user and links to the workspace", async () => {
    render((await pages.DashboardPage()) as ReactNode);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("dashboard");
    expect(screen.getByText("Signed in as ada@example.com")).toBeTruthy();
  });

  it("does not render the dashboard when the session check redirects", async () => {
    mocks.requireSelectedApp.mockRejectedValue(new Error("REDIRECT:/select-app"));
    await expect(pages.DashboardPage()).rejects.toThrow("REDIRECT:/select-app");
  });
});

describe("workspace header", () => {
  it("shows the app dropdown on authenticated pages", async () => {
    render((await pages.NewCustomerPage()) as ReactNode);
    expect(screen.getByRole("combobox", { name: "Switch app" }).textContent).toContain("Freelancers");
  });
});

describe("workspace side navigation", () => {
  const navPages: Array<[string, () => Promise<unknown>, string | null]> = [
    ["dashboard", () => pages.DashboardPage(), null],
    ["customer list", () => pages.CustomersPage({ searchParams: Promise.resolve({}) }), "Customer"],
    ["new customer", () => pages.NewCustomerPage(), "Customer"],
    ["new invoice", () => pages.NewInvoicePage({ searchParams: Promise.resolve({}) }), "Invoice"],
  ];

  beforeEach(() => {
    mocks.listSummaries.mockResolvedValue([]);
    mocks.lastInvoiceDates.mockResolvedValue(new Map());
  });

  it.each(navPages)("renders Customer, Invoice and Logout on the %s page", async (_n, page, current) => {
    render((await page()) as ReactNode);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const marked = within(nav)
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
    expect(marked).toEqual(current ? [current] : []);
    expect(within(nav).getByRole("button", { name: "Logout" })).toBeTruthy();
  });
});
