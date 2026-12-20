import { render, screen, within } from "@testing-library/react";
import { AppShell } from "./app-shell";
import { SideNav } from "./side-nav";

describe("SideNav", () => {
  it("renders a labelled nav with Customer, Invoice and Logout", () => {
    render(<SideNav signOut={vi.fn()} />);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    expect(within(nav).getByRole("link", { name: "Customer" }).getAttribute("href")).toBe(
      "/customers",
    );
    expect(within(nav).getByRole("link", { name: "Invoice" }).getAttribute("href")).toBe(
      "/invoices/new",
    );
    expect(within(nav).getByRole("button", { name: "Logout" })).toBeTruthy();
  });

  it.each([
    ["customers", "Customer"],
    ["invoices", "Invoice"],
  ] as const)("marks only the %s item as the current page", (current, label) => {
    render(<SideNav current={current} signOut={vi.fn()} />);
    const marked = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(marked.map((link) => link.textContent)).toEqual([label]);
  });

  it("marks no item when the page is outside both sections", () => {
    render(<SideNav signOut={vi.fn()} />);
    expect(
      screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current")),
    ).toHaveLength(0);
  });

  it("submits the sign-out action from Logout", () => {
    render(<SideNav signOut={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Logout" });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.closest("form")).toBeTruthy();
  });
});

describe("AppShell side navigation slot", () => {
  it("renders the slot in the nav column beside main when given", () => {
    render(
      <AppShell appId="freelancers" sideNav={<SideNav signOut={vi.fn()} />}>
        content
      </AppShell>,
    );
    expect(screen.getByRole("navigation", { name: "Workspace" })).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Workspace" }).closest(".ib-nav")?.parentElement
        ?.className,
    ).toBe("ib-body");
  });

  it("renders no workspace navigation without the slot", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    expect(screen.queryByRole("navigation", { name: "Workspace" })).toBeNull();
  });
});
