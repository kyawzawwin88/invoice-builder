import { render, screen } from "@testing-library/react";
import { GlassSurface } from "./glass-surface";

describe("GlassSurface", () => {
  it("renders its children inside a frosted glass surface", () => {
    const { container } = render(<GlassSurface className="x">Hello</GlassSurface>);
    expect(screen.getByText("Hello")).toBeTruthy();
    expect(container.querySelector(".liqui-glass.x")).not.toBeNull();
  });
});
