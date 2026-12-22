import { render, screen, within } from "@testing-library/react";
import { Breadcrumbs } from "./breadcrumbs";

const usePathname = vi.fn<() => string | null>();
vi.mock("next/navigation", () => ({ usePathname: () => usePathname() }));

describe("Breadcrumbs", () => {
  it("renders nothing without a pathname", () => {
    usePathname.mockReturnValue(null);
    const { container } = render(<Breadcrumbs />);
    expect(container.firstChild).toBeNull();
  });

  it("renders a labelled nav with an ordered list", () => {
    usePathname.mockReturnValue("/customers/abc/edit");
    render(<Breadcrumbs />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    const items = within(within(nav).getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Dashboard",
      "Customers",
      "Details",
      "Edit",
    ]);
    expect(nav.querySelector("ol")).toBeTruthy();
  });

  it("links every ancestor and leaves the last crumb as the current page", () => {
    usePathname.mockReturnValue("/customers/abc/edit");
    render(<Breadcrumbs />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/dashboard",
      "/customers",
      "/customers/abc",
    ]);
    const current = screen.getByText("Edit");
    expect(current.getAttribute("aria-current")).toBe("page");
    expect(current.closest("a")).toBeNull();
    expect(links.some((l) => l.hasAttribute("aria-current"))).toBe(false);
  });

  it("links Invoice as an ancestor of the invoice routes", () => {
    usePathname.mockReturnValue("/invoices/new");
    render(<Breadcrumbs />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Dashboard", "Invoice", "New"]);
    expect(screen.getByRole("link", { name: "Invoice" }).getAttribute("href")).toBe("/invoices");
    expect(screen.getByText("New").getAttribute("aria-current")).toBe("page");
  });

  it("shows only the current crumb on the dashboard", () => {
    usePathname.mockReturnValue("/dashboard");
    render(<Breadcrumbs />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText("Dashboard").getAttribute("aria-current")).toBe("page");
  });

  it("renders the trail inside the default glass strip", () => {
    usePathname.mockReturnValue("/customers");
    const { container } = render(<Breadcrumbs />);
    const toolbar = container.querySelector(".liqui-glass");
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(toolbar?.contains(nav)).toBe(true);
  });
});
