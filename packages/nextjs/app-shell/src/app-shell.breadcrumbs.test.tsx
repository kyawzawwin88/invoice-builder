import { render, screen, within } from "@testing-library/react";
import { AppShell } from "./app-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/customers/abc" }));

describe("AppShell breadcrumbs (issue #123)", () => {
  it("renders the breadcrumb inside main on authenticated pages", () => {
    render(
      <AppShell appId="freelancers" sideNav={<p>nav</p>}>
        content
      </AppShell>,
    );
    const nav = within(screen.getByRole("main")).getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.textContent).toBe("Dashboard/Customers/Details".replace(/\//g, ""));
  });

  it("omits the breadcrumb on public pages without a side nav", () => {
    render(<AppShell appId="freelancers">content</AppShell>);
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });
});
