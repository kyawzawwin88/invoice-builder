import { render } from "@testing-library/react";
import { DefaultAvatar } from "./default-avatar";

describe("DefaultAvatar", () => {
  it("renders a decorative silhouette hidden from assistive tech", () => {
    const { container } = render(<DefaultAvatar />);
    const svg = container.querySelector("svg.ib-avatar");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("focusable")).toBe("false");
    expect(svg?.textContent).toBe("");
  });
});
