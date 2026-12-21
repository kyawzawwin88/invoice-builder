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

  it("renders every nav item as a glass Button, links staying real links", () => {
    const { container } = render(<SideNav current="customers" signOut={vi.fn()} />);
    const glass = container.querySelectorAll("nav .ib-glass-button");
    expect(glass).toHaveLength(3);
    for (const name of ["Customer", "Invoice"]) {
      const link = screen.getByRole("link", { name });
      expect(link.tagName).toBe("A");
      expect(link.closest(".ib-glass-button")).not.toBeNull();
    }
    const logout = screen.getByRole("button", { name: "Logout" });
    expect(logout.closest(".ib-glass-button")).not.toBeNull();
    expect(container.querySelector(".ib-sidenav-link")).toBeNull();
  });

  it("flags the current glass button as selected", () => {
    render(<SideNav current="invoices" signOut={vi.fn()} />);
    const selected = (name: string) =>
      screen.getByRole("link", { name }).closest(".ib-glass-button")?.getAttribute("data-current");
    expect(selected("Invoice")).toBe("true");
    expect(selected("Customer")).toBeNull();
  });

  it("pins Logout after the nav list with a decorative default avatar, name unchanged", () => {
    const { container } = render(<SideNav signOut={vi.fn()} />);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const form = nav.querySelector("form.ib-sidenav-logout");
    expect(nav.lastElementChild).toBe(form);
    expect(nav.querySelector("ul")?.contains(form)).toBe(false);
    const logout = screen.getByRole("button", { name: "Logout" });
    const avatar = logout.querySelector("svg.ib-avatar");
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  it("places the Theme toggle directly above Logout, after the nav list", () => {
    render(<SideNav signOut={vi.fn()} />);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const wrapper = nav.querySelector(".ib-sidenav-theme") as HTMLElement;
    expect(within(wrapper).getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
    expect(wrapper.previousElementSibling).toBe(nav.querySelector("ul"));
    expect(wrapper.nextElementSibling).toBe(nav.querySelector("form.ib-sidenav-logout"));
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
