import { render, screen } from "@testing-library/react";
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
});
