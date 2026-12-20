import { render, screen } from "@testing-library/react";
import { GlassToolbar } from "./glass-toolbar";

describe("GlassToolbar", () => {
  it("renders its children on a liquid glass surface", () => {
    const { container } = render(
      <GlassToolbar>
        <p>Trail</p>
      </GlassToolbar>,
    );
    const surface = container.querySelector(".liqui-glass.ib-glass-toolbar");
    expect(surface?.contains(screen.getByText("Trail"))).toBe(true);
  });
});
