import { render, screen } from "@testing-library/react";
import { GlassSurface } from "./glass-surface";

describe("GlassSurface", () => {
  it("renders its children inside a dense frosted surface by default", () => {
    const { container } = render(<GlassSurface className="x">Hello</GlassSurface>);
    expect(screen.getByText("Hello")).toBeTruthy();
    const surface = container.querySelector(".liqui-glass.x");
    expect(surface).not.toBeNull();
    expect(surface?.getAttribute("data-material")).not.toBe("clear");
  });

  it("renders the clear tone as a different material than the dense tone", () => {
    const dense = render(<GlassSurface className="d">a</GlassSurface>).container.innerHTML;
    const clear = render(<GlassSurface tone="clear" className="d">a</GlassSurface>).container.innerHTML;
    expect(clear).not.toBe(dense);
  });

  it("lights every surface from the top left", () => {
    const { container } = render(<GlassSurface className="l">a</GlassSurface>);
    const surface = container.querySelector<HTMLElement>(".liqui-glass.l");
    expect(Number(surface?.style.getPropertyValue("--lq-light-x"))).toBeLessThan(0);
    expect(Number(surface?.style.getPropertyValue("--lq-light-y"))).toBeLessThan(0);
  });

  it("lets explicit props override the tone", () => {
    const { container } = render(
      <GlassSurface tone="clear" radius={32} className="n">
        a
      </GlassSurface>,
    );
    expect(container.querySelector(".liqui-glass.n")).not.toBeNull();
  });
});
