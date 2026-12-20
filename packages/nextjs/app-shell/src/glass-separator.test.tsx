import { render } from "@testing-library/react";
import { GlassSeparator } from "./glass-separator";

describe("GlassSeparator", () => {
  it("renders a decorative glass surface hidden from assistive tech", () => {
    const { container } = render(<GlassSeparator />);
    const rule = container.querySelector(".liqui-glass.ib-glass-separator");
    expect(rule?.getAttribute("aria-hidden")).toBe("true");
  });
});
