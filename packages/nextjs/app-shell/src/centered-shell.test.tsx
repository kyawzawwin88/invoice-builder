import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { CenteredShell } from "./centered-shell";
import { THEME_SCRIPT } from "./theme";

describe("CenteredShell", () => {
  it("renders the panel content and the language choice in main, with a skip link", () => {
    const { container } = render(<CenteredShell>panel</CenteredShell>);
    const main = screen.getByRole("main");
    expect(main.id).toBe("main");
    expect(main.classList.contains("ib-centered-main")).toBe(true);
    expect(main.querySelectorAll(".ib-centered-panel")).toHaveLength(1);
    expect(main.textContent).toBe("panelEnglishမြန်မာ");
    expect(screen.getByRole("group", { name: "Language" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Skip to main content" }).getAttribute("href")).toBe("#main");
    expect(container.querySelector("script")?.innerHTML).toBe(THEME_SCRIPT);
  });

  it("renders no navigation, brand, or theme toggle", () => {
    const { container } = render(<CenteredShell>panel</CenteredShell>);
    expect(container.querySelector("aside, nav, .ib-nav")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Invoice Builder" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Theme" })).toBeNull();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["English", "မြန်မာ"]);
  });

  it("keeps the sign-in panel's markup unless a wide panel is asked for", () => {
    const narrow = renderToString(<CenteredShell>panel</CenteredShell>);
    expect(renderToString(<CenteredShell wide={false}>panel</CenteredShell>)).toBe(narrow);
    expect(narrow).toContain("ib-content ib-centered-panel");
    expect(narrow).not.toContain("ib-centered-panel--wide");
    const wide = renderToString(<CenteredShell wide>panel</CenteredShell>);
    expect(wide).not.toBe(narrow);
    expect(wide.replace(" ib-centered-panel--wide", "")).toBe(narrow);
  });
});
