import { render, screen } from "@testing-library/react";
import { GlassButton } from "./glass-button";

describe("GlassButton", () => {
  it("renders a real link inside a glass surface when given href", () => {
    const { container } = render(
      <GlassButton href="/customers" current>
        Customer
      </GlassButton>,
    );
    const link = screen.getByRole("link", { name: "Customer" });
    expect(link.getAttribute("href")).toBe("/customers");
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(container.querySelector(".liqui-glass.ib-glass-button")?.contains(link)).toBe(true);
  });

  it("renders a button that does not mark a current page", () => {
    render(<GlassButton type="submit">Logout</GlassButton>);
    const button = screen.getByRole("button", { name: "Logout" });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.hasAttribute("aria-current")).toBe(false);
  });
});
