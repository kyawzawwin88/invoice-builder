import { render, screen, within } from "@testing-library/react";
import { AppShell } from "./app-shell";
import { APP_LIST } from "./catalog";
import { SideNav } from "./side-nav";
import { THEME_SCRIPT } from "./theme";

const navTop = () => {
  const top = document.querySelector(".ib-nav .ib-nav-top");
  if (!top) throw new Error("nav top section missing");
  return top as HTMLElement;
};

describe("AppShell", () => {
  it("renders a named nav landmark linking every app", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    const nav = screen.getByRole("navigation", { name: "Invoice Builder apps" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      APP_LIST.map((app) => app.url),
    );
  });

  it("marks only the current app with aria-current=page", () => {
    render(<AppShell appId="recruitment">content</AppShell>);
    const current = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Recruitment agencies"]);
  });

  it("wraps all page content in a single content wrapper inside main", () => {
    render(<AppShell appId="freelancers">hello</AppShell>);
    const main = screen.getByRole("main");
    const wrappers = main.querySelectorAll(".ib-content");
    expect(wrappers).toHaveLength(1);
    expect(main.children).toHaveLength(1);
    expect(wrappers[0].textContent).toContain("hello");
  });

  it("renders children in the main landmark with a skip link", () => {
    render(
      <AppShell appId="cross-border">
        <p>hello</p>
      </AppShell>,
    );
    expect(within(screen.getByRole("main")).getByText("hello")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Skip to main content" }).getAttribute("href")).toBe(
      "#main",
    );
  });

  it("shows the app dropdown instead of links when given a selectApp action", () => {
    render(
      <AppShell appId="freelancers" selectApp={async () => {}}>
        content
      </AppShell>,
    );
    expect(screen.queryByRole("navigation", { name: "Invoice Builder apps" })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Switch app" }).textContent).toContain("Freelancers");
  });

  it("omits all header app navigation when hideAppNav is set", () => {
    render(
      <AppShell appId="freelancers" hideAppNav>
        content
      </AppShell>,
    );
    expect(screen.getByText("Invoice Builder")).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Invoice Builder apps" })).toBeNull();
    expect(within(navTop()).queryByRole("link")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});

describe("AppShell admin layout (issue #78)", () => {
  it("has no header element: the banner landmark is gone", () => {
    const { container } = render(<AppShell appId="freelancers">content</AppShell>);
    expect(container.querySelector("header")).toBeNull();
    expect(screen.queryByRole("banner")).toBeNull();
  });

  it("keeps the brand inside a labelled landmark so no content sits outside one", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    const landmark = screen.getByRole("complementary", { name: "Invoice Builder" });
    expect(within(landmark).getByText("Invoice Builder", { selector: ".ib-brand" })).toBeTruthy();
  });

  it("shows the brand as a heading in its own section ahead of the app navigation", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    const section = navTop().querySelector(".ib-brand-section") as HTMLElement;
    const heading = within(section).getByRole("heading", { name: "Invoice Builder" });
    expect(heading.classList.contains("ib-brand")).toBe(true);
    expect(section.nextElementSibling?.matches("nav")).toBe(true);
  });

  it("keeps the theme toggle inside a labelled landmark, with or without the app nav", () => {
    for (const hideAppNav of [false, true]) {
      const { unmount } = render(
        <AppShell appId="freelancers" hideAppNav={hideAppNav}>
          content
        </AppShell>,
      );
      const landmark = screen.getByRole("complementary", { name: "Invoice Builder" });
      expect(within(landmark).getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
      unmount();
    }
  });
});

describe("AppShell admin layout navigation (issue #78)", () => {
  it("renders the brand and app navigation in the nav top section", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    const top = navTop();
    expect(within(top).getByText("Invoice Builder")).toBeTruthy();
    expect(within(top).getByRole("navigation", { name: "Invoice Builder apps" })).toBeTruthy();
  });

  it("keeps the app switcher reachable in the nav top section", () => {
    render(
      <AppShell appId="freelancers" selectApp={async () => {}}>
        content
      </AppShell>,
    );
    expect(within(navTop()).getByRole("combobox", { name: "Switch app" })).toBeTruthy();
  });
});

describe("AppShell admin layout structure (issue #78)", () => {
  it("makes the nav a column of the body beside main, with the side nav below the top section", () => {
    render(
      <AppShell appId="freelancers" sideNav={<nav aria-label="Workspace">items</nav>}>
        content
      </AppShell>,
    );
    const nav = navTop().closest(".ib-nav") as HTMLElement;
    const body = nav.closest(".ib-body") as HTMLElement;
    expect(body.contains(screen.getByRole("main"))).toBe(true);
    expect(nav.contains(screen.getByRole("main"))).toBe(false);
    expect(nav.contains(screen.getByRole("navigation", { name: "Workspace" }))).toBe(true);
    expect(
      navTop().compareDocumentPosition(screen.getByRole("navigation", { name: "Workspace" })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders the pre-paint theme script and the theme control in the nav", () => {
    const { container } = render(<AppShell appId="freelancers">content</AppShell>);
    expect(container.querySelector("script")?.innerHTML).toBe(THEME_SCRIPT);
    const nav = navTop().closest(".ib-nav") as HTMLElement;
    expect(within(nav).getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
  });

  it("renders the theme toggle once, last in the nav column and outside the top block, without a side nav", () => {
    for (const hideAppNav of [false, true]) {
      const { container, unmount } = render(
        <AppShell appId="freelancers" hideAppNav={hideAppNav}>
          content
        </AppShell>,
      );
      const inner = container.querySelector(".ib-nav-inner") as HTMLElement;
      expect(screen.getAllByRole("radiogroup", { name: "Theme" })).toHaveLength(1);
      expect(navTop().querySelector(".ib-toggle-group")).toBeNull();
      expect(inner.lastElementChild?.classList.contains("ib-nav-bottom")).toBe(true);
      expect(inner.lastElementChild?.querySelector(".ib-toggle-group")).not.toBeNull();
      expect(container.querySelector(".ib-glass-separator")).toBeNull();
      unmount();
    }
  });

  it("puts the theme toggle after the workspace items and right before Logout with a side nav", () => {
    render(
      <AppShell appId="freelancers" sideNav={<SideNav signOut={vi.fn()} />}>
        content
      </AppShell>,
    );
    const toggle = screen.getByRole("radiogroup", { name: "Theme" });
    const logout = screen.getByRole("button", { name: "Logout" });
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getAllByRole("radiogroup", { name: "Theme" })).toHaveLength(1);
    expect(navTop().contains(toggle)).toBe(false);
    expect(follows(screen.getByRole("link", { name: "Customer" }), toggle)).toBe(true);
    expect(follows(screen.getByRole("link", { name: "Invoice" }), toggle)).toBe(true);
    expect(follows(toggle, logout)).toBe(true);
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    expect(nav.querySelector(".ib-sidenav-theme")?.nextElementSibling).toBe(logout.closest("form"));
    expect(nav.lastElementChild).toBe(logout.closest("form"));
  });

  it("keeps the theme control on the app selection page", () => {
    render(<AppShell appId="freelancers" hideAppNav>content</AppShell>);
    expect(screen.getByRole("radiogroup", { name: "Theme" })).toBeTruthy();
  });
});
