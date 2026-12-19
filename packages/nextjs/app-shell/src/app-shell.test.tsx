import { render, screen, within } from "@testing-library/react";
import { AppShell } from "./app-shell";
import { APP_LIST } from "./catalog";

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
    expect(screen.getByText("Freelancers", { selector: "summary" })).toBeTruthy();
  });

  it("omits all header app navigation when hideAppNav is set", () => {
    render(
      <AppShell appId="freelancers" hideAppNav>
        content
      </AppShell>,
    );
    expect(screen.getByText("Invoice Builder")).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Invoice Builder apps" })).toBeNull();
    expect(within(screen.getByRole("banner")).queryByRole("link")).toBeNull();
    expect(screen.queryByText("Freelancers", { selector: "summary" })).toBeNull();
  });
});
